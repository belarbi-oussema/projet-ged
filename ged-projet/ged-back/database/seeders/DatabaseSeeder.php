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

        User::create([
            'name' => 'Utilisateur Demo',
            'email' => 'user@ged.test',
            'password' => 'password',
            'role' => 'user',
        ]);

        foreach (['Contrats', 'Factures', 'Rapports', 'Ressources humaines', 'Divers'] as $name) {
            Category::create(['name' => $name]);
        }
    }
}
