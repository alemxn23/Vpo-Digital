#!/bin/bash
# Prueba local (Postgres 16) de la migración 20261216: corre como usuario postgres.
set -e
D=/tmp/pgtest_vpo; B=/usr/lib/postgresql/16/bin
rm -rf -- /tmp/pgtest_vpo; mkdir -p $D
$B/initdb -D $D/data -U postgres >/dev/null; $B/pg_ctl -D $D/data -o "-k $D -p 5499 -c listen_addresses=''" -l $D/log start >/dev/null; sleep 2
P="psql -h $D -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
$P -f "$(dirname "$0")/perfiles_setup_local.sql"
$P -f "$(dirname "$0")/../migrations/20261216000000_cerrar_huecos_perfiles.sql"
t(){ echo "== $1"; printf "begin;\nset local role %s;\nselect set_config('request.jwt.claim.sub','%s',true), set_config('request.jwt.claim.email','%s',true), set_config('request.jwt.claim.role','%s',true);\n%s;\ncommit;\n" "$2" "$3" "$4" "$2" "$5" | $P -t 2>&1 | grep -v "^ *|" | grep -v "^$" | tail -1; }
U=00000000-0000-0000-0000-000000000001
set +e
t "user sets unlimited (debe fallar)" authenticated $U doc@x.com "update profiles set plan_type='unlimited' where id='$U'"
t "user sets role admin (debe fallar)" authenticated $U doc@x.com "update profiles set role='admin' where id='$U'"
t "user approves self (debe fallar)" authenticated $U doc@x.com "update profiles set verification_status='approved' where id='$U'"
t "user edits name + pending (ok)" authenticated $U doc@x.com "update profiles set full_name='Dr X', cedula_profesional='123', verification_status='pending', ine_url='a' where id='$U'"
t "consume credit (ok)" authenticated $U doc@x.com "select consume_vpo_credit()"
t "anon consume (debe fallar)" anon "" "" "select consume_vpo_credit()"
t "anon read view (debe fallar)" anon "" "" "select * from pending_verifications"
t "user approve_doctor (debe fallar)" authenticated $U doc@x.com "select approve_doctor('$U')"
t "admin gives unlimited (ok)" authenticated 00000000-0000-0000-0000-000000000002 mcfidel98@gmail.com "update profiles set plan_type='unlimited', paid_credits=5 where id='$U'"
t "service_role sets credits (ok)" service_role "" "" "update profiles set paid_credits=10 where id='$U'"
$P -c "select plan_type, paid_credits, free_vpos_used_today, verification_status, full_name from profiles where id='$U'"
$P -c "insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000003','new@x.com'); select plan_type, role from profiles where id='00000000-0000-0000-0000-000000000003'"
$B/pg_ctl -D $D/data stop >/dev/null
