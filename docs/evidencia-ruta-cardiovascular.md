# Ruta cardiovascular (perfil Cardiología): evidencia

Implementada en `features/vpo/cardioPathway.ts`. Pendiente de revisión clínica del Dr. Alemán.

## Qué captura y qué calcula
- Datos nuevos (4): riesgo quirúrgico ESC (automático por sitio o manual), síntomas cardiovasculares nuevos, soplo no estudiado, eco en 12 meses, tipo de dispositivo (marcapasos, DAI, TRC).
- Derivados guardados con cada VPO para análisis: `esc_riesgo_cx_calc` y `cardio_conducta` (proceder / completar / diferir).
- Resumen en Listo: riesgo quirúrgico ESC, Lee, METs, NT-proBNP/BNP y conducta.

## Reglas y su fuente
| Regla | Guía |
|---|---|
| Riesgo quirúrgico bajo <1%, intermedio 1-5%, alto >5% | ESC 2022, tabla 4 |
| ≥65 años, factores de riesgo o enfermedad CV + cirugía intermedia/alta: ECG | ESC 2022 clase I |
| Mismo grupo: troponina hs basal | ESC 2022 I; ACC/AHA 2024 IIa |
| Mismo grupo: NT-proBNP/BNP (elevado: NT-proBNP ≥300, BNP ≥92 pg/mL) | ESC 2022 IIa; ACC/AHA 2024 IIa con capacidad pobre o no evaluada |
| Troponina 24 y 48 h posoperatorias | ESC 2022 I |
| Eco: capacidad pobre o péptido elevado antes de cirugía de alto riesgo, soplo no estudiado, síntomas nuevos, valvulopatía moderada-severa, ICC; no repetir si hay eco <12 meses sin cambios | ESC 2022 I; ACC/AHA 2024 |
| Estrés con imagen sólo en alto riesgo + capacidad pobre + probabilidad de cardiopatía isquémica, y sólo si cambia el manejo | ESC 2022 I; ACC/AHA 2024 IIb |
| Condición activa (SCA/IAM reciente, ICC descompensada, EAo severa sintomática, BAV avanzado, arritmia no controlada): diferir electiva | ESC 2022; ACC/AHA 2024 |
| Urgencia: no retrasar por estudios | ESC 2022; ACC/AHA 2024 |
| Dispositivos: interrogación (≤12 meses marcapasos, ≤6 meses DAI), plan para electrocauterio | ESC 2022; HRS/ASA |

## Referencias
- Halvorsen S, et al. 2022 ESC Guidelines on cardiovascular assessment and management of patients undergoing non-cardiac surgery. Eur Heart J. 2022;43:3826-3924.
- Thompson A, et al. 2024 AHA/ACC/ACS/ASNC/HRS/SCA/SCCT/SCMR/SVM Guideline for Perioperative Cardiovascular Management for Noncardiac Surgery. Circulation. 2024;150:e351-e442.
- Marchandot B, Carmona A, Morel O. Comparación ESC 2022 vs ACC/AHA 2024. Eur Heart J Open. 2024;5(1):oeae105.
- Zhang L-J, et al. Cardiac Biomarkers Predicting MACE in Patients Undergoing Noncardiac Surgery: A Meta-Analysis. Front Physiol. 2019;9:1923. BNP/NT-proBNP RR 3.92; troponina RR 5.52.
- Writing Committee for the VISION Study Investigators. Association of postoperative high-sensitivity troponin levels with myocardial injury and 30-day mortality. JAMA. 2017;317:1642-1651.
- Wijeysundera DN, et al. Assessment of functional capacity before major non-cardiac surgery (METS). Lancet. 2018;391:2631-2640. DASI predice mejor que la impresión subjetiva.
- Zhang K, et al. Virtual preoperative assessment in surgical patients: a systematic review and meta-analysis. J Clin Anesth. 2021;75:110540. 15 estudios, 31,496 pacientes; cancelaciones ~2%, satisfacción ~90%.
