#!/bin/bash
# Prueba local (Postgres 16) del enlace de regalo (20261216010000). Corre como usuario postgres.
set -e
D=/tmp/pgtest_regalo; B=/usr/lib/postgresql/16/bin
rm -rf -- /tmp/pgtest_regalo; mkdir -p $D
$B/initdb -D $D/data -U postgres >/dev/null; $B/pg_ctl -D $D/data -o "-k $D -p 5498 -c listen_addresses=''" -l $D/log start >/dev/null; sleep 2
P="psql -h $D -p 5498 -U postgres -v ON_ERROR_STOP=1 -q"
$P -f "$(dirname "$0")/perfiles_setup_local.sql"
$P -f "$(dirname "$0")/../migrations/20261216000000_cerrar_huecos_perfiles.sql"
$P -f "$(dirname "$0")/../migrations/20261216010000_enlace_mes_de_regalo.sql"
t(){ echo "== $1"; printf "begin;\nset local role %s;\nselect set_config('request.jwt.claim.sub','%s',true), set_config('request.jwt.claim.email','%s',true), set_config('request.jwt.claim.role','%s',true);\n%s;\ncommit;\n" "$2" "$3" "$4" "$2" "$5" | $P -t -A 2>&1 | grep -v "^|" | grep -v "^$" | tail -1; }
U=00000000-0000-0000-0000-000000000001; A=00000000-0000-0000-0000-000000000002
$P -c "insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000009','otro@x.com')"
set +e
t "doctor crea enlace (debe fallar)" authenticated $U doc@x.com "select create_gift_link('doc@x.com')"
t "anon crea enlace (debe fallar)" anon "" "" "select create_gift_link('doc@x.com')"
TOKEN=$(t "admin crea enlace" authenticated $A mcfidel98@gmail.com "select create_gift_link('doc@x.com', 30, 60, 'prueba')" | tail -1)
echo "token: [$TOKEN] largo ${#TOKEN}"
t "anon lee gift_links (debe fallar)" anon "" "" "select count(*) from gift_links"
t "doctor lee gift_links (debe fallar)" authenticated $U doc@x.com "select count(*) from gift_links"
t "doctor se pone unlimited_until (debe fallar)" authenticated $U doc@x.com "update profiles set unlimited_until=now()+interval '1 year' where id='$U'"
t "anon canjea (debe fallar)" anon "" "" "select redeem_gift_link('$TOKEN')"
t "otra cuenta canjea" authenticated 00000000-0000-0000-0000-000000000009 otro@x.com "select redeem_gift_link('$TOKEN')"
t "token falso" authenticated $U doc@x.com "select redeem_gift_link('xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')"
t "doctor canjea (ok)" authenticated $U doc@x.com "select redeem_gift_link('$TOKEN')"
t "doctor canjea otra vez" authenticated $U doc@x.com "select redeem_gift_link('$TOKEN')"
$P -c "update profiles set free_vpos_used_today=2, last_vpo_date=(now() at time zone 'America/Mexico_City')::date, paid_credits=0 where id='$U'"
t "consume con mes ilimitado (true, sin descontar)" authenticated $U doc@x.com "select consume_vpo_credit()"
$P -c "select plan_type, paid_credits, free_vpos_used_today, unlimited_until::date - current_date as dias from profiles where id='$U'"
$P -c "update profiles set unlimited_until=now()-interval '1 day' where id='$U'"
t "consume ya vencido y sin créditos (false)" authenticated $U doc@x.com "select consume_vpo_credit()"
T2=$(t "admin crea enlace caducado" authenticated $A mcfidel98@gmail.com "select create_gift_link('doc@x.com', 30, 0)" | tail -1)
sleep 1
t "canjea caducado" authenticated $U doc@x.com "select redeem_gift_link('$T2')"
$B/pg_ctl -D $D/data stop >/dev/null
