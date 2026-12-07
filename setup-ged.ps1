# Initialise un nouveau projet GED Laravel et Angular.
$ErrorActionPreference = 'Stop'
$env:NG_CLI_ANALYTICS = 'false'

$root  = Join-Path $PSScriptRoot 'ged-projet'
$back  = Join-Path $root 'ged-back'
$front = Join-Path $root 'ged-front'

function Write-Utf8([string]$Path, [string]$Content) {
    $dir = Split-Path $Path -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Content.Replace("`r`n", "`n"), $utf8)
}
function Need([string]$Cmd, [string]$Hint) {
    if (-not (Get-Command $Cmd -ErrorAction SilentlyContinue)) { throw "$Cmd est introuvable. $Hint" }
}
function Run([string]$Title, [scriptblock]$Block) {
    Write-Host "`n==> $Title" -ForegroundColor Cyan
    $global:LASTEXITCODE = 0
    & $Block
    if ($LASTEXITCODE -ne 0) { throw "Echec de l'etape : $Title" }
}

# Vérifications
Need php      'Installez PHP 8.2+ (XAMPP ou php.net) et ajoutez-le au PATH.'
Need composer 'Installez Composer : https://getcomposer.org'
Need node     'Installez Node.js 20+ : https://nodejs.org'
Need npm      'Installez Node.js 20+ : https://nodejs.org'
if ([int](php -r "echo PHP_VERSION_ID;") -lt 80200) { throw 'PHP 8.2 ou plus est requis.' }
if ([int]((node -v).TrimStart('v').Split('.')[0]) -lt 20) { throw 'Node.js 20 ou plus est requis.' }
if (Test-Path $root) { throw "Le dossier $root existe déjà. Le script ne modifie pas un projet existant." }
New-Item -ItemType Directory -Force -Path $root | Out-Null

# API
Run 'Laravel : creation du projet' { Set-Location $root; composer create-project laravel/laravel ged-back --prefer-dist --no-interaction }
Run 'Laravel : API + Sanctum'      { Set-Location $back; php artisan install:api --no-interaction }
Run 'Laravel : Lighthouse GraphQL' { Set-Location $back; composer require nuwave/lighthouse --no-interaction }

Write-Host "`n==> Back-end : ecriture des fichiers" -ForegroundColor Cyan

Write-Utf8 "$back\config\cors.php" @'
<?php

return [
    'paths' => ['graphql', 'api/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => ['http://localhost:4200', 'http://127.0.0.1:4200'],
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => ['Content-Disposition'],
    'max_age' => 0,
    'supports_credentials' => false,
];
'@

Write-Utf8 "$back\database\migrations\2026_01_01_000001_create_categories_table.php" @'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('categories');
    }
};
'@

Write-Utf8 "$back\database\migrations\2026_01_01_000002_add_role_to_users_table.php" @'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('user');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role');
        });
    }
};
'@

Write-Utf8 "$back\database\migrations\2026_01_01_000003_create_documents_table.php" @'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('original_name');
            $table->string('path');
            $table->string('mime')->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->string('status')->default('active');
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
'@

Write-Utf8 "$back\app\Models\User.php" @'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = ['name', 'email', 'password', 'role'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }
}
'@

Write-Utf8 "$back\app\Models\Category.php" @'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name'];

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }
}
'@

Write-Utf8 "$back\app\Models\Document.php" @'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class Document extends Model
{
    protected $fillable = [
        'title', 'description', 'original_name', 'path', 'mime',
        'size', 'status', 'category_id', 'user_id',
    ];

    protected static function booted(): void
    {
        static::deleting(fn (Document $document) => Storage::delete($document->path));
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
'@

Write-Utf8 "$back\database\seeders\DatabaseSeeder.php" @'
<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::create([
            'name' => 'Administrateur',
            'email' => 'admin@ged.test',
            'password' => 'password',
            'role' => 'admin',
        ]);

        foreach (['Contrats', 'Factures', 'Rapports', 'Ressources humaines', 'Divers'] as $name) {
            Category::create(['name' => $name]);
        }
    }
}
'@

Write-Utf8 "$back\app\GraphQL\Mutations\Login.php" @'
<?php

namespace App\GraphQL\Mutations;

use App\Models\User;
use GraphQL\Error\Error;
use Illuminate\Support\Facades\Hash;

class Login
{
    public function __invoke($root, array $args): array
    {
        $user = User::where('email', $args['email'])->first();

        if (! $user || ! Hash::check($args['password'], $user->password)) {
            throw new Error('Identifiants invalides.');
        }

        return [
            'token' => $user->createToken('spa')->plainTextToken,
            'user' => $user,
        ];
    }
}
'@

Write-Utf8 "$back\app\GraphQL\Mutations\UploadDocument.php" @'
<?php

namespace App\GraphQL\Mutations;

use App\Models\Document;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;

class UploadDocument
{
    public function __invoke($root, array $args): Document
    {
        /** @var UploadedFile $file */
        $file = $args['file'];
        $size = $file->getSize();
        $mime = $file->getClientMimeType();
        $path = $file->store('documents');

        return Document::create([
            'title' => $args['title'],
            'description' => $args['description'] ?? null,
            'category_id' => $args['category_id'] ?? null,
            'original_name' => $file->getClientOriginalName(),
            'path' => $path,
            'mime' => $mime,
            'size' => $size,
            'status' => 'active',
            'user_id' => Auth::guard('sanctum')->id(),
        ]);
    }
}
'@

Write-Utf8 "$back\app\GraphQL\Queries\DocumentsBuilder.php" @'
<?php

namespace App\GraphQL\Queries;

use App\Models\Document;
use Illuminate\Database\Eloquent\Builder;

class DocumentsBuilder
{
    public function build($root, array $args): Builder
    {
        $query = Document::query()->latest();

        if (! empty($args['search'])) {
            $term = '%' . $args['search'] . '%';
            $query->where(function ($q) use ($term) {
                $q->where('title', 'like', $term)
                  ->orWhere('original_name', 'like', $term)
                  ->orWhere('description', 'like', $term);
            });
        }

        return $query;
    }
}
'@

Write-Utf8 "$back\app\GraphQL\Queries\Stats.php" @'
<?php

namespace App\GraphQL\Queries;

use App\Models\Category;
use App\Models\Document;

class Stats
{
    public function __invoke($root, array $args): array
    {
        return [
            'total' => Document::count(),
            'active' => Document::where('status', 'active')->count(),
            'archived' => Document::where('status', 'archived')->count(),
            'categories' => Category::count(),
            'total_size' => (float) Document::sum('size'),
        ];
    }
}
'@

Write-Utf8 "$back\graphql\schema.graphql" @'
"A datetime string with format `Y-m-d H:i:s`."
scalar DateTime @scalar(class: "Nuwave\\Lighthouse\\Schema\\Types\\Scalars\\DateTime")

scalar Upload @scalar(class: "Nuwave\\Lighthouse\\Schema\\Types\\Scalars\\Upload")

enum DocumentStatus {
    active
    archived
}

type User {
    id: ID!
    name: String!
    email: String!
    role: String!
}

type Category {
    id: ID!
    name: String!
    documents_count: Int! @count(relation: "documents")
}

type Document {
    id: ID!
    title: String!
    description: String
    original_name: String!
    mime: String
    size: Int!
    status: DocumentStatus!
    created_at: DateTime!
    category: Category @belongsTo
    user: User @belongsTo
}

type AuthPayload {
    token: String!
    user: User!
}

type Stats {
    total: Int!
    active: Int!
    archived: Int!
    categories: Int!
    total_size: Float!
}

type Query {
    me: User @guard(with: ["sanctum"]) @auth

    stats: Stats! @guard(with: ["sanctum"]) @field(resolver: "App\\GraphQL\\Queries\\Stats")

    categories: [Category!]! @guard(with: ["sanctum"]) @all(model: "Category")

    documents(
        search: String
        status: DocumentStatus @eq
        category_id: ID @eq
    ): [Document!]!
        @guard(with: ["sanctum"])
        @paginate(defaultCount: 10, maxCount: 100, builder: "App\\GraphQL\\Queries\\DocumentsBuilder@build")
}

type Mutation {
    login(email: String!, password: String!): AuthPayload!
        @field(resolver: "App\\GraphQL\\Mutations\\Login")

    uploadDocument(file: Upload!, title: String!, description: String, category_id: ID): Document!
        @guard(with: ["sanctum"])
        @field(resolver: "App\\GraphQL\\Mutations\\UploadDocument")

    setDocumentStatus(id: ID!, status: DocumentStatus!): Document
        @guard(with: ["sanctum"])
        @update

    deleteDocument(id: ID!): Document @guard(with: ["sanctum"]) @delete

    createCategory(name: String! @rules(apply: ["required", "unique:categories,name"])): Category!
        @guard(with: ["sanctum"])
        @create

    deleteCategory(id: ID!): Category @guard(with: ["sanctum"]) @delete
}
'@

Write-Utf8 "$back\routes\api.php" @'
<?php

use App\Models\Document;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::middleware('auth:sanctum')->get('/documents/{document}/download', function (Document $document) {
    return Storage::download($document->path, $document->original_name);
});
'@

Run 'Laravel : migrations + donnees de depart' { Set-Location $back; php artisan migrate:fresh --seed --force }
Run 'Laravel : validation du schema GraphQL'   { Set-Location $back; php artisan lighthouse:validate-schema }

# Interface
Run 'Angular : creation du projet (CLI 19)' { Set-Location $root; npx -y "@angular/cli@19" new ged-front --routing --style=scss --ssr=false --skip-git --defaults }
Run 'Angular : Material + Apollo'           { Set-Location $front; npm install "@angular/material@19" "@angular/cdk@19" "apollo-angular@8" "@apollo/client@3" "graphql@16" --legacy-peer-deps }

Write-Host "`n==> Front-end : ecriture des fichiers" -ForegroundColor Cyan

# Thème Material
$aj = Join-Path $front 'angular.json'
$txt = [System.IO.File]::ReadAllText($aj)
$txt = $txt.Replace('"src/styles.scss"', '"node_modules/@angular/material/prebuilt-themes/azure-blue.css", "src/styles.scss"')
Write-Utf8 $aj $txt

# Retirer l’écran d’accueil Angular
foreach ($f in 'app.component.html', 'app.component.scss', 'app.component.spec.ts') {
    $p = Join-Path $front "src\app\$f"
    if (Test-Path $p) { Remove-Item $p -Force }
}

Write-Utf8 "$front\src\index.html" @'
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>GED - Archivage des documents</title>
  <base href="/">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" type="image/x-icon" href="favicon.ico">
  <link rel="preconnect" href="https://fonts.gstatic.com">
  <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet">
</head>
<body>
  <app-root></app-root>
</body>
</html>
'@

Write-Utf8 "$front\src\styles.scss" @'
html, body { height: 100%; }
body { margin: 0; font-family: Roboto, "Helvetica Neue", sans-serif; background: #f4f5f9; }
.page { max-width: 1100px; margin: 24px auto; padding: 0 16px; }
.page.narrow { max-width: 640px; }
.head { display: flex; justify-content: space-between; align-items: center; }
.filters { display: flex; gap: 12px; flex-wrap: wrap; align-items: baseline; }
.form { display: flex; flex-direction: column; gap: 8px; margin-top: 16px; }
table { width: 100%; }
.sub { font-size: 12px; color: #666; }
.badge { padding: 2px 10px; border-radius: 12px; background: #d7f0dc; font-size: 12px; }
.badge.arch { background: #e3e3e8; }
.spacer { flex: 1; }
'@

Write-Utf8 "$front\src\app\app.component.ts" @'
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {}
'@

Write-Utf8 "$front\src\app\app.config.ts" @'
import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideApollo } from 'apollo-angular';
import { HttpLink } from 'apollo-angular/http';
import { InMemoryCache } from '@apollo/client/core';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { GRAPHQL_URL } from './core/config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAnimationsAsync(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideApollo(() => ({
      link: inject(HttpLink).create({ uri: GRAPHQL_URL }),
      cache: new InMemoryCache(),
    })),
  ],
};
'@

Write-Utf8 "$front\src\app\app.routes.ts" @'
import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'documents', loadComponent: () => import('./pages/documents.component').then(m => m.DocumentsComponent) },
      { path: 'upload', loadComponent: () => import('./pages/upload.component').then(m => m.UploadComponent) },
      { path: 'categories', loadComponent: () => import('./pages/categories.component').then(m => m.CategoriesComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
'@

Write-Utf8 "$front\src\app\core\config.ts" @'
export const API_URL = 'http://localhost:8000/api';
export const GRAPHQL_URL = 'http://localhost:8000/graphql';
'@

Write-Utf8 "$front\src\app\core\models.ts" @'
export interface User { id: string; name: string; email: string; role: string; }
export interface Category { id: string; name: string; documents_count?: number; }
export interface Doc {
  id: string;
  title: string;
  description?: string | null;
  original_name: string;
  mime?: string | null;
  size: number;
  status: 'active' | 'archived';
  created_at: string;
  category?: Category | null;
  user?: { name: string } | null;
}
export interface PaginatorInfo { total: number; currentPage: number; lastPage: number; perPage: number; }
export interface Stats { total: number; active: number; archived: number; categories: number; total_size: number; }
'@

Write-Utf8 "$front\src\app\core\format.ts" @'
export function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' o';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko';
  if (bytes < 1024 ** 3) return (bytes / 1024 / 1024).toFixed(1) + ' Mo';
  return (bytes / 1024 ** 3).toFixed(2) + ' Go';
}
'@

Write-Utf8 "$front\src\app\core\auth.interceptor.ts" @'
import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  return next(token ? req.clone({ setHeaders: { Authorization: 'Bearer ' + token } }) : req);
};
'@

Write-Utf8 "$front\src\app\core\auth.guard.ts" @'
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() || router.createUrlTree(['/login']);
};
'@

Write-Utf8 "$front\src\app\core\auth.service.ts" @'
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Apollo, gql } from 'apollo-angular';
import { tap } from 'rxjs';
import { User } from './models';

const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user { id name email role }
    }
  }
`;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apollo = inject(Apollo);
  private router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem('token'));
  readonly user = signal<User | null>(JSON.parse(localStorage.getItem('user') ?? 'null'));
  readonly isLoggedIn = computed(() => !!this.token());

  login(email: string, password: string) {
    return this.apollo
      .mutate<{ login: { token: string; user: User } }>({ mutation: LOGIN, variables: { email, password } })
      .pipe(
        tap(res => {
          const payload = res.data!.login;
          localStorage.setItem('token', payload.token);
          localStorage.setItem('user', JSON.stringify(payload.user));
          this.token.set(payload.token);
          this.user.set(payload.user);
        }),
      );
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.token.set(null);
    this.user.set(null);
    this.router.navigate(['/login']);
  }
}
'@

Write-Utf8 "$front\src\app\core\documents.service.ts" @'
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { map } from 'rxjs';
import { API_URL, GRAPHQL_URL } from './config';
import { Category, Doc, PaginatorInfo, Stats } from './models';

const DOCUMENTS = gql`
  query Documents($page: Int, $first: Int!, $search: String, $status: DocumentStatus, $category_id: ID) {
    documents(page: $page, first: $first, search: $search, status: $status, category_id: $category_id) {
      data {
        id title description original_name mime size status created_at
        category { id name }
        user { name }
      }
      paginatorInfo { total currentPage lastPage perPage }
    }
  }
`;
const STATS = gql`query { stats { total active archived categories total_size } }`;
const CATEGORIES = gql`query { categories { id name documents_count } }`;
const SET_STATUS = gql`
  mutation SetStatus($id: ID!, $status: DocumentStatus!) {
    setDocumentStatus(id: $id, status: $status) { id status }
  }
`;
const DELETE_DOC = gql`mutation DeleteDoc($id: ID!) { deleteDocument(id: $id) { id } }`;
const CREATE_CAT = gql`mutation CreateCat($name: String!) { createCategory(name: $name) { id name } }`;
const DELETE_CAT = gql`mutation DeleteCat($id: ID!) { deleteCategory(id: $id) { id } }`;

const UPLOAD =
  'mutation($file: Upload!, $title: String!, $description: String, $category_id: ID) {' +
  ' uploadDocument(file: $file, title: $title, description: $description, category_id: $category_id) { id title } }';

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private apollo = inject(Apollo);
  private http = inject(HttpClient);

  list(v: { page: number; first: number; search?: string; status?: string; category_id?: string }) {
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

  remove(id: string) {
    return this.apollo.mutate({ mutation: DELETE_DOC, variables: { id } });
  }

  createCategory(name: string) {
    return this.apollo.mutate({ mutation: CREATE_CAT, variables: { name } });
  }

  removeCategory(id: string) {
    return this.apollo.mutate({ mutation: DELETE_CAT, variables: { id } });
  }

  // Suit la spécification multipart GraphQL utilisée par Lighthouse.
  upload(file: File, title: string, description?: string, categoryId?: string) {
    const form = new FormData();
    form.append('operations', JSON.stringify({
      query: UPLOAD,
      variables: { file: null, title, description: description ?? null, category_id: categoryId ?? null },
    }));
    form.append('map', JSON.stringify({ '0': ['variables.file'] }));
    form.append('0', file);
    return this.http
      .post<{ data?: { uploadDocument: { id: string } }; errors?: { message: string }[] }>(GRAPHQL_URL, form)
      .pipe(
        map(res => {
          if (res.errors?.length) throw new Error(res.errors[0].message);
          return res.data!.uploadDocument;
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
'@

Write-Utf8 "$front\src\app\pages\login.component.ts" @'
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <div class="wrap">
      <mat-card>
        <mat-card-header>
          <mat-card-title>GED &ndash; Archivage</mat-card-title>
          <mat-card-subtitle>Connexion</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <form (ngSubmit)="submit()" class="form">
            <mat-form-field appearance="outline">
              <mat-label>E-mail</mat-label>
              <input matInput type="email" name="email" [(ngModel)]="email" required>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Mot de passe</mat-label>
              <input matInput type="password" name="password" [(ngModel)]="password" required>
            </mat-form-field>
            @if (error) { <p class="err">{{ error }}</p> }
            <button mat-flat-button type="submit" [disabled]="loading">Se connecter</button>
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .wrap { display: grid; place-items: center; min-height: 100vh; }
    mat-card { width: 380px; padding: 16px; }
    .err { color: #b3261e; margin: 0; }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = 'admin@ged.test';
  password = 'password';
  error = '';
  loading = false;

  submit() {
    this.loading = true;
    this.error = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => { this.error = e.message; this.loading = false; },
    });
  }
}
'@

Write-Utf8 "$front\src\app\pages\shell.component.ts" @'
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule],
  template: `
    <mat-toolbar color="primary">
      <span class="brand">GED</span>
      <a mat-button routerLink="/dashboard" routerLinkActive="on">Tableau de bord</a>
      <a mat-button routerLink="/documents" routerLinkActive="on">Documents</a>
      <a mat-button routerLink="/upload" routerLinkActive="on">D&eacute;poser</a>
      <a mat-button routerLink="/categories" routerLinkActive="on">Cat&eacute;gories</a>
      <span class="spacer"></span>
      <span>{{ auth.user()?.name }}</span>
      <button mat-icon-button (click)="auth.logout()" title="Deconnexion"><mat-icon>logout</mat-icon></button>
    </mat-toolbar>
    <router-outlet />
  `,
  styles: [`
    .brand { font-weight: 500; margin-right: 16px; }
    .on { background: rgba(255, 255, 255, .18); }
  `],
})
export class ShellComponent {
  auth = inject(AuthService);
}
'@

Write-Utf8 "$front\src\app\pages\dashboard.component.ts" @'
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { DocumentsService } from '../core/documents.service';
import { formatSize } from '../core/format';
import { Stats } from '../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [MatCardModule],
  template: `
    <div class="page">
      <h1>Tableau de bord</h1>
      @if (stats(); as s) {
        <div class="cards">
          <mat-card><mat-card-content><div class="n">{{ s.total }}</div>Documents</mat-card-content></mat-card>
          <mat-card><mat-card-content><div class="n">{{ s.active }}</div>Actifs</mat-card-content></mat-card>
          <mat-card><mat-card-content><div class="n">{{ s.archived }}</div>Archiv&eacute;s</mat-card-content></mat-card>
          <mat-card><mat-card-content><div class="n">{{ s.categories }}</div>Cat&eacute;gories</mat-card-content></mat-card>
          <mat-card><mat-card-content><div class="n">{{ fmt(s.total_size) }}</div>Espace utilis&eacute;</mat-card-content></mat-card>
        </div>
      }
    </div>
  `,
  styles: [`
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
    .n { font-size: 2rem; font-weight: 500; }
  `],
})
export class DashboardComponent implements OnInit {
  private svc = inject(DocumentsService);
  stats = signal<Stats | null>(null);
  fmt = formatSize;

  ngOnInit() {
    this.svc.stats().subscribe(s => this.stats.set(s));
  }
}
'@

Write-Utf8 "$front\src\app\pages\documents.component.ts" @'
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { DocumentsService } from '../core/documents.service';
import { formatSize } from '../core/format';
import { Category, Doc } from '../core/models';

@Component({
  selector: 'app-documents',
  imports: [
    FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule,
    MatInputModule, MatPaginatorModule, MatSelectModule, MatTableModule,
  ],
  template: `
    <div class="page">
      <div class="head">
        <h1>Documents</h1>
        <a mat-flat-button routerLink="/upload"><mat-icon>upload</mat-icon> D&eacute;poser</a>
      </div>

      <div class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Rechercher</mat-label>
          <input matInput [(ngModel)]="search" (keyup.enter)="reload()">
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Statut</mat-label>
          <mat-select [(ngModel)]="status" (selectionChange)="reload()">
            <mat-option value="">Tous</mat-option>
            <mat-option value="active">Actifs</mat-option>
            <mat-option value="archived">Archiv&eacute;s</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Cat&eacute;gorie</mat-label>
          <mat-select [(ngModel)]="categoryId" (selectionChange)="reload()">
            <mat-option [value]="null">Toutes</mat-option>
            @for (c of categories(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <button mat-stroked-button (click)="reload()">Rechercher</button>
      </div>

      <table mat-table [dataSource]="items()" class="mat-elevation-z2">
        <ng-container matColumnDef="title">
          <th mat-header-cell *matHeaderCellDef>Titre</th>
          <td mat-cell *matCellDef="let d">{{ d.title }}<div class="sub">{{ d.original_name }}</div></td>
        </ng-container>
        <ng-container matColumnDef="category">
          <th mat-header-cell *matHeaderCellDef>Cat&eacute;gorie</th>
          <td mat-cell *matCellDef="let d">{{ d.category?.name ?? '-' }}</td>
        </ng-container>
        <ng-container matColumnDef="size">
          <th mat-header-cell *matHeaderCellDef>Taille</th>
          <td mat-cell *matCellDef="let d">{{ fmt(d.size) }}</td>
        </ng-container>
        <ng-container matColumnDef="date">
          <th mat-header-cell *matHeaderCellDef>Date</th>
          <td mat-cell *matCellDef="let d">{{ d.created_at.slice(0, 16) }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Statut</th>
          <td mat-cell *matCellDef="let d">
            @if (d.status === 'active') { <span class="badge">Actif</span> }
            @else { <span class="badge arch">Archiv&eacute;</span> }
          </td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let d">
            <button mat-icon-button title="Telecharger" (click)="svc.download(d)"><mat-icon>download</mat-icon></button>
            @if (d.status === 'active') {
              <button mat-icon-button title="Archiver" (click)="toggle(d)"><mat-icon>archive</mat-icon></button>
            } @else {
              <button mat-icon-button title="Restaurer" (click)="toggle(d)"><mat-icon>unarchive</mat-icon></button>
            }
            <button mat-icon-button title="Supprimer" (click)="remove(d)"><mat-icon>delete</mat-icon></button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let row; columns: cols"></tr>
      </table>

      @if (!items().length) { <p>Aucun document.</p> }

      <mat-paginator
        [length]="total()" [pageSize]="pageSize" [pageIndex]="pageIndex"
        [pageSizeOptions]="[10, 25, 50]" (page)="onPage($event)" />
    </div>
  `,
})
export class DocumentsComponent implements OnInit {
  svc = inject(DocumentsService);
  private snack = inject(MatSnackBar);

  items = signal<Doc[]>([]);
  total = signal(0);
  categories = signal<Category[]>([]);
  search = '';
  status = 'active';
  categoryId: string | null = null;
  pageIndex = 0;
  pageSize = 10;
  cols = ['title', 'category', 'size', 'date', 'status', 'actions'];
  fmt = formatSize;

  ngOnInit() {
    this.svc.categories().subscribe(c => this.categories.set(c));
    this.load();
  }

  reload() {
    this.pageIndex = 0;
    this.load();
  }

  load() {
    this.svc
      .list({
        page: this.pageIndex + 1,
        first: this.pageSize,
        search: this.search || undefined,
        status: this.status || undefined,
        category_id: this.categoryId ?? undefined,
      })
      .subscribe({
        next: r => { this.items.set(r.data); this.total.set(r.paginatorInfo.total); },
        error: e => this.notify(e.message),
      });
  }

  onPage(e: PageEvent) {
    this.pageIndex = e.pageIndex;
    this.pageSize = e.pageSize;
    this.load();
  }

  toggle(d: Doc) {
    const target = d.status === 'active' ? 'archived' : 'active';
    this.svc.setStatus(d.id, target).subscribe({
      next: () => {
        this.notify(target === 'archived' ? 'Document archiv\u00e9.' : 'Document restaur\u00e9.');
        this.load();
      },
      error: e => this.notify(e.message),
    });
  }

  remove(d: Doc) {
    if (!confirm('Supprimer d\u00e9finitivement ce document ?')) return;
    this.svc.remove(d.id).subscribe({
      next: () => { this.notify('Document supprim\u00e9.'); this.load(); },
      error: e => this.notify(e.message),
    });
  }

  private notify(msg: string) {
    this.snack.open(msg, 'OK', { duration: 3500 });
  }
}
'@

Write-Utf8 "$front\src\app\pages\upload.component.ts" @'
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DocumentsService } from '../core/documents.service';
import { Category } from '../core/models';

@Component({
  selector: 'app-upload',
  imports: [FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <div class="page narrow">
      <h1>D&eacute;poser un document</h1>
      <mat-card>
        <mat-card-content>
          <form (ngSubmit)="submit()" class="form">
            <input #fi type="file" hidden (change)="onFile($event)">
            <button mat-stroked-button type="button" (click)="fi.click()">
              <mat-icon>attach_file</mat-icon> Choisir un fichier
            </button>
            <span>{{ file?.name ?? 'Aucun fichier' }}</span>

            <mat-form-field appearance="outline">
              <mat-label>Titre</mat-label>
              <input matInput name="title" [(ngModel)]="title" required>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Description</mat-label>
              <textarea matInput rows="3" name="description" [(ngModel)]="description"></textarea>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Cat&eacute;gorie</mat-label>
              <mat-select name="category" [(ngModel)]="categoryId">
                <mat-option [value]="null">Aucune</mat-option>
                @for (c of categories(); track c.id) {
                  <mat-option [value]="c.id">{{ c.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button mat-flat-button type="submit" [disabled]="!file || !title || loading">Enregistrer</button>
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
})
export class UploadComponent implements OnInit {
  private svc = inject(DocumentsService);
  private router = inject(Router);
  private snack = inject(MatSnackBar);

  categories = signal<Category[]>([]);
  title = '';
  description = '';
  categoryId: string | null = null;
  file: File | null = null;
  loading = false;

  ngOnInit() {
    this.svc.categories().subscribe(c => this.categories.set(c));
  }

  onFile(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0] ?? null;
    this.file = f;
    if (f && !this.title) this.title = f.name.replace(/\.[^.]+$/, '');
  }

  submit() {
    if (!this.file) return;
    this.loading = true;
    this.svc
      .upload(this.file, this.title, this.description || undefined, this.categoryId ?? undefined)
      .subscribe({
        next: () => {
          this.snack.open('Document enregistr\u00e9.', 'OK', { duration: 3000 });
          this.router.navigate(['/documents']);
        },
        error: e => {
          this.loading = false;
          this.snack.open(e.message, 'OK', { duration: 5000 });
        },
      });
  }
}
'@

Write-Utf8 "$front\src\app\pages\categories.component.ts" @'
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DocumentsService } from '../core/documents.service';
import { Category } from '../core/models';

@Component({
  selector: 'app-categories',
  imports: [FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    <div class="page narrow">
      <h1>Cat&eacute;gories</h1>
      <form (ngSubmit)="add()" class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Nouvelle cat&eacute;gorie</mat-label>
          <input matInput name="name" [(ngModel)]="name" required>
        </mat-form-field>
        <button mat-flat-button type="submit" [disabled]="!name">Ajouter</button>
      </form>

      @for (c of categories(); track c.id) {
        <mat-card class="row">
          <span>{{ c.name }} <span class="sub">({{ c.documents_count }} documents)</span></span>
          <span class="spacer"></span>
          <button mat-icon-button title="Supprimer" (click)="remove(c)"><mat-icon>delete</mat-icon></button>
        </mat-card>
      }
    </div>
  `,
  styles: [`.row { display: flex; align-items: center; padding: 8px 16px; margin-bottom: 8px; }`],
})
export class CategoriesComponent implements OnInit {
  private svc = inject(DocumentsService);
  private snack = inject(MatSnackBar);

  categories = signal<Category[]>([]);
  name = '';

  ngOnInit() {
    this.load();
  }

  load() {
    this.svc.categories().subscribe(c => this.categories.set(c));
  }

  add() {
    this.svc.createCategory(this.name).subscribe({
      next: () => { this.name = ''; this.load(); },
      error: e => this.snack.open(e.message, 'OK', { duration: 4000 }),
    });
  }

  remove(c: Category) {
    if (!confirm('Supprimer cette cat\u00e9gorie ?')) return;
    this.svc.removeCategory(c.id).subscribe({
      next: () => this.load(),
      error: e => this.snack.open(e.message, 'OK', { duration: 4000 }),
    });
  }
}
'@

Run 'Angular : verification de la compilation' { Set-Location $front; npx ng build --configuration development }

Write-Host "`n=====================================================" -ForegroundColor Green
Write-Host ' PROJET GENERE AVEC SUCCES'                              -ForegroundColor Green
Write-Host "=====================================================" -ForegroundColor Green
Write-Host " Dossier  : $root"
Write-Host ' Lancer   : clic droit sur start-ged.ps1 > Executer avec PowerShell'
Write-Host ' Front    : http://localhost:4200'
Write-Host ' API      : http://localhost:8000/graphql'
Write-Host ' Login    : admin@ged.test / password'
