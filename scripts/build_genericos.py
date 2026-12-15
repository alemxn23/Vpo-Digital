# Genera data/genericosMx.ts a partir de las listas en scripts/genericos_fuente/.
# nNN.txt: nombres del Cuadro Básico de Medicamentos del IMSS por grupo terapéutico
# (actualización 1 nov 2026, leídos en parte). complemento.txt: genéricos comunes agregados a mano.
# Uso: python3 scripts/build_genericos.py
import re, unicodedata, glob, json, sys
raw = sys.argv[1] if len(sys.argv) > 1 else 'scripts/genericos_fuente'
repo = '.'
GROUPS = {'n01':'Analgesia','n03':'Cardiología','n05':'Endocrinología y metabolismo','n06':'Enfermedades infecciosas',
 'n07':'Inmunoalergia','n08':'Gastroenterología','n09':'Gineco-obstetricia','n10':'Hematología','n12':'Nefrología y urología',
 'n13':'Neumología','n14':'Neurología','n16':'Oncología','n18':'Planificación familiar','n19':'Psiquiatría','n20':'Reumatología y traumatología'}
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c)!='Mn').lower().strip()
def pretty(s):
    s = s.strip().lower()
    s = '/'.join(p[:1].upper()+p[1:] for p in s.split('/'))
    def tok(m):
        w = m.group(0)
        if re.fullmatch(r'(i{1,3}|iv|v|vi{1,3}|ix|x)', w) or re.fullmatch(r'[a-df-xz]\d?', w) or re.fullmatch(r'[a-z]\d', w):
            return w.upper()
        return w
    s = re.sub(r'(?<![\wÀ-ÿ])[a-z]{1,4}\d?(?![\wÀ-ÿ])', lambda m: tok(m) if m.start() > 0 else m.group(0), s)
    s = s.replace('von willebrand', 'von Willebrand').replace('L-ornitina-l-aspartato', 'L-ornitina-L-aspartato')
    return s
curated = []
for f in ['data/medications.ts','data/ema_medications.ts']:
    curated += re.findall(r"name:\s*['\"]([^'\"]+)['\"]", open(f'{repo}/{f}').read())
cur = [norm(c) for c in curated]
def is_curated(n):
    k = norm(n)
    return any(c == k or c.startswith(k+' ') or c.startswith(k+' (') for c in cur)
entries, seen, skipped = [], set(), []
def add(name, group, origin):
    k = norm(name)
    if not k or k in seen: return
    seen.add(k)
    if is_curated(name): skipped.append(name); return
    entries.append({'name': pretty(name), 'group': group, 'origin': origin})
for code, group in GROUPS.items():
    for line in open(f'{raw}/{code}.txt'):
        if line.strip(): add(line, group, 'imss')
for line in open(f'{raw}/complemento.txt'):
    if line.strip():
        g, n = line.strip().split('|'); add(n, g, 'complemento')
entries.sort(key=lambda e: norm(e['name']))
out = ["/**",
" * Genéricos en español para ampliar la búsqueda de medicamentos.",
" *",
" * origin 'imss': nombre tomado del Cuadro Básico de Medicamentos del IMSS",
" *   (PDF por grupo terapéutico, actualización del 1 de noviembre de 2026).",
" *   Los PDF largos se leyeron solo en parte, así que la lista no está completa.",
" * origin 'complemento': genérico de uso común en México agregado a mano para",
" *   cubrir las letras que no se alcanzaron a leer; no viene del IMSS.",
" *",
" * Ninguno trae indicación perioperatoria: se agregan como 'No Clasificado'.",
" * Se omiten los que ya están en la base curada (data/medications.ts, data/ema_medications.ts).",
" */",
"export interface GenericoMx { name: string; group: string; origin: 'imss' | 'complemento'; }",
"",
"export const GENERICOS_MX: GenericoMx[] = ["]
for e in entries:
    out.append(f"    {{ name: {json.dumps(e['name'], ensure_ascii=False)}, group: {json.dumps(e['group'], ensure_ascii=False)}, origin: '{e['origin']}' }},")
out.append("];")
open(f'{repo}/data/genericosMx.ts','w').write('\n'.join(out)+'\n')
print(len(entries), 'entries;', sum(e['origin']=='imss' for e in entries), 'imss;', len(skipped), 'skipped as curated')
