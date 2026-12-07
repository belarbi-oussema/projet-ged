<?php

namespace App\GraphQL\Mutations;

use App\Models\ActivityLog;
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

        if (! $user->is_active) {
            throw new Error('Ce compte est désactivé. Contactez un administrateur.');
        }

        ActivityLog::record('login', $user->name, null, $user->id);

        return [
            'token' => $user->createToken('spa')->plainTextToken,
            'user' => $user,
        ];
    }
}
