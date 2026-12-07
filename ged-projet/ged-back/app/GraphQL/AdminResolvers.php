<?php

namespace App\GraphQL;

use App\Models\ActivityLog;
use App\Models\Document;
use App\Models\User;
use App\Support\Metrics;
use GraphQL\Error\Error;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class AdminResolvers
{
    private function admin(): User
    {
        $user = Auth::guard('sanctum')->user();
        if (! $user || $user->role !== 'admin') {
            throw new Error('Accès réservé aux administrateurs.');
        }

        return $user;
    }

    public function overview($root, array $args): array
    {
        $this->admin();

        return [
            'users_count' => User::count(),
            'admins_count' => User::where('role', 'admin')->count(),
            'documents_count' => Document::count(),
            'storage_bytes' => (float) Document::sum('size'),
            'ai_analyzed' => Document::whereNotNull('ai_summary')->count(),
            'ai_claude' => Document::where('ai_mode', 'claude')->count(),
            'by_category' => Metrics::byCategory(),
            'by_user' => Metrics::byUser(),
            'by_month' => Metrics::byMonth(),
        ];
    }

    public function users($root, array $args)
    {
        $this->admin();

        return User::orderBy('id')->get();
    }

    public function activity($root, array $args)
    {
        $this->admin();

        return ActivityLog::with('user')->latest('id')->limit(min($args['limit'] ?? 40, 200))->get();
    }

    public function createUser($root, array $args): User
    {
        $this->admin();

        $v = Validator::make($args, [
            'name' => 'required|string|max:100',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:6',
            'role' => 'required|in:admin,user',
        ]);
        if ($v->fails()) {
            throw new Error($v->errors()->first());
        }

        $u = User::create($v->validated() + ['is_active' => true]);
        ActivityLog::record('user_create', $u->email);

        return $u;
    }

    public function updateUser($root, array $args): User
    {
        $me = $this->admin();
        $u = User::findOrFail($args['id']);

        if ($u->id === $me->id && (
            (isset($args['role']) && $args['role'] !== 'admin') ||
            (isset($args['is_active']) && ! $args['is_active'])
        )) {
            throw new Error('Vous ne pouvez pas retirer vos propres droits ni désactiver votre compte.');
        }

        $data = array_filter([
            'role' => $args['role'] ?? null,
            'is_active' => $args['is_active'] ?? null,
        ], fn ($x) => $x !== null);

        if (isset($data['role']) && ! in_array($data['role'], ['admin', 'user'], true)) {
            throw new Error('Rôle invalide.');
        }

        $u->update($data);
        if (isset($data['is_active']) && ! $data['is_active']) {
            $u->tokens()->delete();
        }
        ActivityLog::record('user_update', $u->email);

        return $u;
    }

    public function deleteUser($root, array $args): User
    {
        $me = $this->admin();
        $u = User::findOrFail($args['id']);

        if ($u->id === $me->id) {
            throw new Error('Vous ne pouvez pas supprimer votre propre compte.');
        }

        $u->documents->each->delete();
        $u->tokens()->delete();
        $u->delete();
        ActivityLog::record('user_delete', $u->email);

        return $u;
    }
}
