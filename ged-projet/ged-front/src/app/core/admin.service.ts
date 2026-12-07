import { Injectable, inject } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { map } from 'rxjs';
import { ActivityItem, AdminOverview, User } from './models';

const USER_FIELDS = 'id name email role is_active created_at documents_count';

const OVERVIEW = gql`query { adminOverview {
  users_count admins_count documents_count storage_bytes ai_analyzed ai_claude
  by_category { label value } by_user { label value } by_month { label value } } }`;
const USERS = gql`query { adminUsers { ${USER_FIELDS} } }`;
const ACTIVITY = gql`query ($limit: Int) { activityLogs(limit: $limit) { id action label created_at user { name } } }`;
const CREATE_USER = gql`mutation ($name: String!, $email: String!, $password: String!, $role: String!) {
  createUser(name: $name, email: $email, password: $password, role: $role) { ${USER_FIELDS} } }`;
const UPDATE_USER = gql`mutation ($id: ID!, $role: String, $is_active: Boolean) {
  updateUser(id: $id, role: $role, is_active: $is_active) { ${USER_FIELDS} } }`;
const DELETE_USER = gql`mutation ($id: ID!) { deleteUser(id: $id) { id } }`;

@Injectable({ providedIn: 'root' })
export class AdminService {
  private apollo = inject(Apollo);

  overview() {
    return this.apollo.query<{ adminOverview: AdminOverview }>({ query: OVERVIEW, fetchPolicy: 'network-only' })
      .pipe(map(r => r.data.adminOverview));
  }

  users() {
    return this.apollo.query<{ adminUsers: User[] }>({ query: USERS, fetchPolicy: 'network-only' })
      .pipe(map(r => r.data.adminUsers));
  }

  activity(limit = 60) {
    return this.apollo.query<{ activityLogs: ActivityItem[] }>({ query: ACTIVITY, variables: { limit }, fetchPolicy: 'network-only' })
      .pipe(map(r => r.data.activityLogs));
  }

  createUser(v: { name: string; email: string; password: string; role: string }) {
    return this.apollo.mutate({ mutation: CREATE_USER, variables: v });
  }

  updateUser(id: string, patch: { role?: string; is_active?: boolean }) {
    return this.apollo.mutate({ mutation: UPDATE_USER, variables: { id, ...patch } });
  }

  deleteUser(id: string) {
    return this.apollo.mutate({ mutation: DELETE_USER, variables: { id } });
  }
}
