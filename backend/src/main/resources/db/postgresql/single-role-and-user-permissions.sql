-- Service Desk: migración a rol único por usuario + permisos individuales.
-- Idempotente. Se ejecuta solo en PostgreSQL desde UserRoleSchemaMigration.

CREATE TABLE IF NOT EXISTS user_role_history (
    id           BIGSERIAL PRIMARY KEY,
    username     VARCHAR(50)  NOT NULL,
    role         VARCHAR(50)  NOT NULL,
    granted_date TIMESTAMP,
    archived_at  TIMESTAMP    NOT NULL DEFAULT now(),
    reason       VARCHAR(120) NOT NULL
);

-- 1. Traslada a user_permission los permisos de los roles que se van a archivar.
INSERT INTO user_permission (username, permission)
SELECT DISTINCT r.username, rp.permission
FROM (
    SELECT ur.username, ur.role,
           ROW_NUMBER() OVER (
               PARTITION BY ur.username
               ORDER BY CASE ur.role WHEN 'ADMIN' THEN 0 WHEN 'TECHNICIAN' THEN 1 WHEN 'USER' THEN 2 ELSE 3 END,
                        ur.granted_date NULLS LAST, ur.role
           ) AS rn
    FROM user_role ur
) r
JOIN role_permission rp ON rp.role = r.role
WHERE r.rn > 1
ON CONFLICT DO NOTHING;

-- 2. Archiva los roles sobrantes.
INSERT INTO user_role_history (username, role, granted_date, reason)
SELECT r.username, r.role, r.granted_date, 'single-role migration'
FROM (
    SELECT ur.username, ur.role, ur.granted_date,
           ROW_NUMBER() OVER (
               PARTITION BY ur.username
               ORDER BY CASE ur.role WHEN 'ADMIN' THEN 0 WHEN 'TECHNICIAN' THEN 1 WHEN 'USER' THEN 2 ELSE 3 END,
                        ur.granted_date NULLS LAST, ur.role
           ) AS rn
    FROM user_role ur
) r
WHERE r.rn > 1;

-- 3. Elimina los roles sobrantes conservando uno por usuario.
DELETE FROM user_role ur
USING (
    SELECT username, role,
           ROW_NUMBER() OVER (
               PARTITION BY username
               ORDER BY CASE role WHEN 'ADMIN' THEN 0 WHEN 'TECHNICIAN' THEN 1 WHEN 'USER' THEN 2 ELSE 3 END,
                        granted_date NULLS LAST, role
           ) AS rn
    FROM user_role
) r
WHERE ur.username = r.username AND ur.role = r.role AND r.rn > 1;

-- 4. Usuarios sin rol reciben USER (si el rol existe).
INSERT INTO user_role (username, role, granted_date)
SELECT u.username, 'USER', now()
FROM "user" u
WHERE NOT EXISTS (SELECT 1 FROM user_role ur WHERE ur.username = u.username)
  AND EXISTS (SELECT 1 FROM app_role ar WHERE ar.name = 'USER');

-- 5. Garantiza la restricción de rol único.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uk_user_role_username') THEN
        ALTER TABLE user_role ADD CONSTRAINT uk_user_role_username UNIQUE (username);
    END IF;
END
$$;
