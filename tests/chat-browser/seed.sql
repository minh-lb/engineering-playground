-- Isolated local/CI database only. Never run this against production.
INSERT INTO users (id, email, display_name, password_hash, preferred_locale, created_at)
VALUES (gen_random_uuid(), 'chat-demo@playground.local', 'Chat Demo',
  'scrypt-v1$35e9dcb213bb8029086f3e396f9c0235$f41278c822db7d6f667625c1d2b7e45e9974a74bb51a68b9639e9cb1bbf14ef248c4a38841fa7106bb3b5a7b5fb0dbeb08994757fbc52aad8f4c50c7671a17ce', 'vi', now())
ON CONFLICT (email) DO NOTHING;
