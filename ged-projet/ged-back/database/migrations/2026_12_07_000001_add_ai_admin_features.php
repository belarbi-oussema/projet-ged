<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->text('ai_summary')->nullable();
            $table->text('ai_tags')->nullable();
            $table->string('ai_mode')->nullable();
            $table->longText('content_text')->nullable();
            $table->boolean('starred')->default(false);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_active')->default(true);
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action');
            $table->string('label')->nullable();
            $table->unsignedBigInteger('document_id')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('is_active'));
        Schema::table('documents', fn (Blueprint $t) => $t->dropColumn(['ai_summary', 'ai_tags', 'ai_mode', 'content_text', 'starred']));
    }
};
