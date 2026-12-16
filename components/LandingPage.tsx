import React from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { MONTHLY_UNLIMITED_PRICE_MXN, PRO_PRICE_MXN, SINGLE_VPO_PRICE_MXN } from '../config/pricing';
import { SPECIALTIES } from '../config/specialties';

interface LandingPageProps {
    onShowAuth: (tab: 'login' | 'register') => void;
}

// Portada v2: una sola acción clara (empezar), la especialidad y los planes.
// Sin imágenes pesadas ni tarjetas repetidas.

const PASOS = [
    { n: '1', t: 'Captura', d: 'Datos, antecedentes y laboratorios en pasos cortos.' },
    { n: '2', t: 'Escalas solas', d: 'ASA, Lee, Caprini, ARISCAT y más se calculan mientras escribes.' },
    { n: '3', t: 'PDF y nota', d: 'Descargas el PDF con tus logos y copias la nota al expediente.' },
];

const PLANES = [
    { nombre: 'Gratis', precio: '$0', detalle: '3 VPOs al mes', items: ['Todas las escalas', 'PDF y nota'] },
    { nombre: 'Mensual', precio: `$${MONTHLY_UNLIMITED_PRICE_MXN}`, detalle: 'al mes', items: ['VPOs ilimitadas', 'PDF con tus logos'], destacado: true },
    { nombre: 'Pro', precio: `$${PRO_PRICE_MXN}`, detalle: 'al mes', items: ['Ilimitadas y sin marca', 'Se guarda en tu Drive', 'Historial de pacientes'] },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onShowAuth }) => {
    return (
        <div className="min-h-screen bg-white text-slate-800" style={{ fontFamily: "'Inter', sans-serif" }}>
            <header className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
                <img src="/logo.png?v=9" alt="VPO Digital" className="h-9 w-auto object-contain" />
                <button
                    onClick={() => onShowAuth('login')}
                    className="text-sm font-semibold text-clinical-navy px-4 py-2 rounded-full hover:bg-slate-100 transition-colors"
                >
                    Entrar
                </button>
            </header>

            <main className="max-w-5xl mx-auto px-5">
                {/* Hero: una sola acción */}
                <section className="pt-10 pb-14 md:pt-16 md:pb-20 max-w-2xl">
                    <h1 className="text-4xl md:text-5xl font-bold leading-tight tracking-tight text-slate-900">
                        Tu valoración preoperatoria, lista en minutos.
                    </h1>
                    <p className="mt-4 text-lg text-slate-600 leading-relaxed">
                        Captura al paciente, las escalas se calculan solas y sale el PDF para el expediente.
                        Hecha para anestesiología, medicina interna y cardiología.
                    </p>
                    <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                        <button
                            onClick={() => onShowAuth('register')}
                            className="inline-flex items-center justify-center gap-2 bg-clinical-navy text-white font-semibold px-6 py-3.5 rounded-xl shadow-sm hover:brightness-110 active:scale-[0.98] transition-all"
                        >
                            Empezar gratis <ChevronRight size={18} />
                        </button>
                        <button
                            onClick={() => onShowAuth('login')}
                            className="text-sm font-medium text-slate-600 hover:text-clinical-navy px-2 py-2"
                        >
                            Ya tengo cuenta
                        </button>
                    </div>
                </section>

                {/* Especialidades */}
                <section className="pb-14">
                    <h2 className="text-sm font-semibold text-slate-500 mb-4">Se adapta a tu especialidad</h2>
                    <div className="grid sm:grid-cols-3 gap-3">
                        {SPECIALTIES.map((s) => (
                            <div key={s.id} className="rounded-2xl border border-slate-200 p-5">
                                <p className="text-2xl" aria-hidden>{s.emoji}</p>
                                <p className="mt-2 font-semibold text-slate-900">{s.label}</p>
                                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{s.landing}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Cómo funciona */}
                <section className="pb-14">
                    <h2 className="text-sm font-semibold text-slate-500 mb-4">Cómo funciona</h2>
                    <ol className="grid sm:grid-cols-3 gap-3">
                        {PASOS.map((p) => (
                            <li key={p.n} className="flex gap-3 rounded-2xl bg-slate-50 p-5">
                                <span className="w-7 h-7 shrink-0 rounded-full bg-clinical-navy text-white text-sm font-semibold flex items-center justify-center">{p.n}</span>
                                <span>
                                    <span className="block font-semibold text-slate-900">{p.t}</span>
                                    <span className="block mt-0.5 text-sm text-slate-600">{p.d}</span>
                                </span>
                            </li>
                        ))}
                    </ol>
                </section>

                {/* Planes */}
                <section className="pb-16">
                    <h2 className="text-sm font-semibold text-slate-500 mb-4">Planes</h2>
                    <div className="grid sm:grid-cols-3 gap-3">
                        {PLANES.map((p) => (
                            <div
                                key={p.nombre}
                                className={`rounded-2xl p-5 border ${p.destacado ? 'border-clinical-navy ring-1 ring-clinical-navy' : 'border-slate-200'}`}
                            >
                                <p className="font-semibold text-slate-900">{p.nombre}</p>
                                <p className="mt-1">
                                    <span className="text-3xl font-bold text-slate-900">{p.precio}</span>
                                    <span className="ml-1 text-sm text-slate-500">{p.detalle}</span>
                                </p>
                                <ul className="mt-4 space-y-2">
                                    {p.items.map((i) => (
                                        <li key={i} className="flex items-center gap-2 text-sm text-slate-700">
                                            <Check size={16} className="text-emerald-600 shrink-0" /> {i}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <p className="mt-4 text-sm text-slate-500">¿Solo una? También puedes pagar ${SINGLE_VPO_PRICE_MXN} por VPO.</p>
                    <button
                        onClick={() => onShowAuth('register')}
                        className="mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-clinical-navy text-white font-semibold px-6 py-3.5 rounded-xl hover:brightness-110 transition-all"
                    >
                        Empezar gratis <ChevronRight size={18} />
                    </button>
                </section>
            </main>

            <footer className="border-t border-slate-100">
                <div className="max-w-5xl mx-auto px-5 py-8 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between text-sm text-slate-500">
                    <span>© {new Date().getFullYear()} VPO Digital</span>
                    <nav className="flex gap-5">
                        <a href="mailto:novolutionlabs@gmail.com" className="hover:text-clinical-navy">Soporte</a>
                        <a href="/privacidad" className="hover:text-clinical-navy">Privacidad</a>
                        <a href="/terminos" className="hover:text-clinical-navy">Términos</a>
                    </nav>
                    <a href="https://novolutionlabs.com" target="_blank" rel="noopener noreferrer" className="hover:text-clinical-navy">
                        Desarrollado por <span className="font-semibold text-slate-700">Novolution Labs</span>
                    </a>
                </div>
            </footer>
        </div>
    );
};
