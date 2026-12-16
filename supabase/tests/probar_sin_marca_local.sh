#!/bin/bash
# Prueba local (Postgres 16) del plan Sin marca (20261216020000). Corre como usuario postgres.
set -e
D=/tmp/pgtest_sinmarca; B=/usr/lib/postgresql/16/bin
rm -rf -- /tmp/pgtest_sinmarca; mkdir -p $D
$B/initdb -D $D/data -U postgres >/dev/null; $B/pg_ctl -D $D/data -o "-k $D -p 5497 -c listen_addresses=''" -l $D/log start >/dev/null; sleep 2
P="psql -h $D -p 5497 -U postgres -v ON_ERROR_STOP=1 -q"
$P -f "$(dirname "$0")/perfiles_setup_local.sql"
$P -f "$(dirname "$0")/../migrations/20261216000000_cerrar_huecos_perfiles.sql"
$P -f "$(dirname "$0")/../migrations/20261216010000_enlace_mes_de_regalo.sql"
$P -f "$(dirname "$0")/../migrations/20261216020000_plan_sin_marca.sql"
t(){ echo "== $1"; printf "begin;\nset local role %s;\nselect set_config('request.jwt.claim.sub','%s',true), set_config('request.jwt.claim.email','%s',true), set_config('request.jwt.claim.role','%s',true);\n%s;\ncommit;\n" "$2" "$3" "$4" "$2" "$5" | $P -t -A 2>&1 | grep -v "^|" | grep -v "^$" | tail -1; }
U=00000000-0000-0000-0000-000000000001
set +e
t "doctor se pone sin_marca (debe fallar)" authenticated $U doc@x.com "update profiles set sin_marca=true where id='$U'"
t "doctor cambia su nombre (ok)" authenticated $U doc@x.com "update profiles set full_name='Dr Prueba' where id='$U' returning full_name"
t "service_role pone sin_marca (ok)" service_role "" "" "update profiles set sin_marca=true where id='$U' returning sin_marca"
$P -c "select id, sin_marca from profiles order by id"
$B/pg_ctl -D $D/data stop >/dev/null
