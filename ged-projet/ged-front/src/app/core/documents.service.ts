import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { map } from 'rxjs';
import { API_URL, GRAPHQL_URL } from './config';
import {
  AiAnswer,
  Category,
  Doc,
  DocumentShare,
  DocumentVersion,
  PaginatorInfo,
  Stats,
  User,
  UserNotification,
} from './models';

const DOC_FIELDS = `
  id title description original_name mime size status starred created_at version_number expires_at can_download can_manage
  ai_summary ai_tags ai_mode
  category { id name }
  user { id name }
`;

const DOCUMENTS = gql`
  query Documents($page: Int, $first: Int!, $search: String, $status: DocumentStatus, $category_id: ID, $starred: Boolean,
    $date_from: String, $date_to: String, $file_type: String, $visibility: String) {
    documents(page: $page, first: $first, search: $search, status: $status, category_id: $category_id, starred: $starred,
      date_from: $date_from, date_to: $date_to, file_type: $file_type, visibility: $visibility) {
      data { ${DOC_FIELDS} }
      paginatorInfo { total currentPage lastPage perPage }
    }
  }
`;
const STATS = gql`query { stats { total active archived categories total_size starred ai_analyzed
  by_category { label value } by_month { label value } } }`;
const CATEGORIES = gql`query { categories { id name documents_count } }`;
const SET_STATUS = gql`
  mutation SetStatus($id: ID!, $status: DocumentStatus!) {
    setDocumentStatus(id: $id, status: $status) { id status }
  }
`;
const TOGGLE_STAR = gql`mutation ($id: ID!) { toggleStar(id: $id) { id starred } }`;
const REANALYZE = gql`mutation ($id: ID!) { reanalyzeDocument(id: $id) { ${DOC_FIELDS} } }`;
const ASK = gql`
  query Ask($question: String!) {
    askAssistant(question: $question) {
      answer mode
      sources { ${DOC_FIELDS} }
    }
  }
`;
const DELETE_DOC = gql`mutation DeleteDoc($id: ID!) { deleteDocument(id: $id) { id } }`;
const CREATE_CAT = gql`mutation CreateCat($name: String!) { createCategory(name: $name) { id name } }`;
const DELETE_CAT = gql`mutation DeleteCat($id: ID!) { deleteCategory(id: $id) { id } }`;
const SHAREABLE_USERS = gql`query { shareableUsers { id name email role is_active created_at } }`;
const DOCUMENT_SHARES = gql`
  query DocumentShares($document_id: ID!) {
    documentShares(document_id: $document_id) {
      id permission created_at user { id name email role is_active created_at }
    }
  }
`;
const DOCUMENT_VERSIONS = gql`
  query DocumentVersions($document_id: ID!) {
    documentVersions(document_id: $document_id) {
      id version_number original_name mime size ai_summary created_at creator { name }
    }
  }
`;
const USER_NOTIFICATIONS = gql`
  query UserNotifications($unread_only: Boolean) {
    userNotifications(unread_only: $unread_only) {
      id type message read_at created_at document { id title }
    }
  }
`;
const SHARE_DOCUMENT = gql`
  mutation ShareDocument($document_id: ID!, $user_id: ID!, $permission: SharePermission!) {
    shareDocument(document_id: $document_id, user_id: $user_id, permission: $permission) {
      id permission created_at user { id name email role is_active created_at }
    }
  }
`;
const REVOKE_SHARE = gql`
  mutation RevokeShare($document_id: ID!, $user_id: ID!) {
    revokeDocumentShare(document_id: $document_id, user_id: $user_id)
  }
`;
const DOCUMENT_EXPIRY = gql`
  mutation SetDocumentExpiry($id: ID!, $expires_at: String) {
    setDocumentExpiry(id: $id, expires_at: $expires_at) { ${DOC_FIELDS} }
  }
`;
const UPLOAD_VERSION =
  'mutation($document_id: ID!, $file: Upload!) { uploadDocumentVersion(document_id: $document_id, file: $file)' +
  ' { ' + DOC_FIELDS + ' } }';
const RESTORE_VERSION = gql`
  mutation RestoreVersion($document_id: ID!, $version_id: ID!) {
    restoreDocumentVersion(document_id: $document_id, version_id: $version_id) { ${DOC_FIELDS} }
  }
`;
const MARK_NOTIFICATION_READ = gql`
  mutation MarkNotificationRead($id: ID!) {
    markNotificationRead(id: $id) { id type message read_at created_at document { id title } }
  }
`;

const UPLOAD =
  'mutation($file: Upload!, $title: String!, $description: String, $category_id: ID, $expires_at: String) {' +
  ' uploadDocument(file: $file, title: $title, description: $description, category_id: $category_id, expires_at: $expires_at)' +
  ' { id title ai_summary ai_tags ai_mode expires_at category { id name } } }';

export interface UploadResult {
  id: string; title: string; ai_summary?: string | null; ai_tags?: string[] | null; ai_mode?: string | null;
  expires_at?: string | null;
  category?: { id: string; name: string } | null;
}

interface UploadResponse<T> {
  data?: Record<string, T>;
  errors?: { message: string }[];
}

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private apollo = inject(Apollo);
  private http = inject(HttpClient);

  list(v: {
    page: number;
    first: number;
    search?: string;
    status?: string;
    category_id?: string;
    starred?: boolean;
    date_from?: string;
    date_to?: string;
    file_type?: string;
    visibility?: string;
  }) {
    return this.apollo
      .query<{ documents: { data: Doc[]; paginatorInfo: PaginatorInfo } }>({
        query: DOCUMENTS, variables: v, fetchPolicy: 'network-only',
      })
      .pipe(map(r => r.data.documents));
  }

  stats() {
    return this.apollo.query<{ stats: Stats }>({ query: STATS, fetchPolicy: 'network-only' }).pipe(map(r => r.data.stats));
  }

  categories() {
    return this.apollo.query<{ categories: Category[] }>({ query: CATEGORIES, fetchPolicy: 'network-only' }).pipe(map(r => r.data.categories));
  }

  setStatus(id: string, status: 'active' | 'archived') {
    return this.apollo.mutate({ mutation: SET_STATUS, variables: { id, status } });
  }

  toggleStar(id: string) {
    return this.apollo.mutate({ mutation: TOGGLE_STAR, variables: { id } });
  }

  reanalyze(id: string) {
    return this.apollo.mutate<{ reanalyzeDocument: Doc }>({ mutation: REANALYZE, variables: { id } })
      .pipe(map(r => r.data!.reanalyzeDocument));
  }

  ask(question: string) {
    return this.apollo
      .query<{ askAssistant: AiAnswer }>({ query: ASK, variables: { question }, fetchPolicy: 'network-only' })
      .pipe(map(r => r.data.askAssistant));
  }

  remove(id: string) {
    return this.apollo.mutate({ mutation: DELETE_DOC, variables: { id } });
  }

  createCategory(name: string) {
    return this.apollo.mutate({ mutation: CREATE_CAT, variables: { name } });
  }

  removeCategory(id: string) {
    return this.apollo.mutate({ mutation: DELETE_CAT, variables: { id } });
  }

  shareableUsers() {
    return this.apollo.query<{ shareableUsers: User[] }>({ query: SHAREABLE_USERS, fetchPolicy: 'network-only' })
      .pipe(map(r => r.data.shareableUsers));
  }

  shares(documentId: string) {
    return this.apollo.query<{ documentShares: DocumentShare[] }>({
      query: DOCUMENT_SHARES, variables: { document_id: documentId }, fetchPolicy: 'network-only',
    }).pipe(map(r => r.data.documentShares));
  }

  versions(documentId: string) {
    return this.apollo.query<{ documentVersions: DocumentVersion[] }>({
      query: DOCUMENT_VERSIONS, variables: { document_id: documentId }, fetchPolicy: 'network-only',
    }).pipe(map(r => r.data.documentVersions));
  }

  notifications(unreadOnly = false) {
    return this.apollo.query<{ userNotifications: UserNotification[] }>({
      query: USER_NOTIFICATIONS, variables: { unread_only: unreadOnly }, fetchPolicy: 'network-only',
    }).pipe(map(r => r.data.userNotifications));
  }

  markNotificationRead(id: string) {
    return this.apollo.mutate<{ markNotificationRead: UserNotification }>({
      mutation: MARK_NOTIFICATION_READ, variables: { id },
    }).pipe(map(r => r.data!.markNotificationRead));
  }

  shareDocument(documentId: string, userId: string, permission: DocumentShare['permission']) {
    return this.apollo.mutate<{ shareDocument: DocumentShare }>({
      mutation: SHARE_DOCUMENT,
      variables: { document_id: documentId, user_id: userId, permission },
    }).pipe(map(r => r.data!.shareDocument));
  }

  revokeShare(documentId: string, userId: string) {
    return this.apollo.mutate<{ revokeDocumentShare: boolean }>({
      mutation: REVOKE_SHARE, variables: { document_id: documentId, user_id: userId },
    }).pipe(map(r => r.data!.revokeDocumentShare));
  }

  setExpiry(id: string, expiresAt: string | null) {
    return this.apollo.mutate<{ setDocumentExpiry: Doc }>({
      mutation: DOCUMENT_EXPIRY, variables: { id, expires_at: expiresAt },
    }).pipe(map(r => r.data!.setDocumentExpiry));
  }

  uploadVersion(documentId: string, file: File) {
    return this.uploadFile<Doc>('uploadDocumentVersion', UPLOAD_VERSION, { document_id: documentId, file: null }, file);
  }

  restoreVersion(documentId: string, versionId: string) {
    return this.apollo.mutate<{ restoreDocumentVersion: Doc }>({
      mutation: RESTORE_VERSION, variables: { document_id: documentId, version_id: versionId },
    }).pipe(map(r => r.data!.restoreDocumentVersion));
  }

  // Suit la spécification multipart GraphQL utilisée par Lighthouse.
  upload(file: File, title: string, description?: string, categoryId?: string, expiresAt?: string) {
    const variables = { file: null, title, description: description ?? null, category_id: categoryId ?? null, expires_at: expiresAt ?? null };
    return this.uploadFile<UploadResult>('uploadDocument', UPLOAD, variables, file);
  }

  private uploadFile<T>(operation: string, query: string, variables: object, file: File) {
    const form = new FormData();
    form.append('operations', JSON.stringify({
      query,
      variables,
    }));
    form.append('map', JSON.stringify({ '0': ['variables.file'] }));
    form.append('0', file);
    return this.http
      .post<UploadResponse<T>>(GRAPHQL_URL, form)
      .pipe(
        map(res => {
          if (res.errors?.length) throw new Error(res.errors[0].message);
          const result = res.data?.[operation];
          if (!result) throw new Error('Le téléversement a échoué sans réponse du serveur.');
          return result;
        }),
      );
  }

  download(doc: Doc) {
    this.http.get(API_URL + '/documents/' + doc.id + '/download', { responseType: 'blob' }).subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.original_name;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
}
