import { useCallback, useDeferredValue } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { VPOData } from '../types';

type VpoWatch = {
    (): VPOData;
    <K extends keyof VPOData>(name: K): VPOData[K];
};

/**
 * Lee los valores del formulario VPO sin volver a dibujar toda la app.
 *
 * Antes cada sección llamaba `watch()` de react-hook-form. Esa función suscribe al
 * componente raíz (App), así que cada tecla volvía a dibujar la app completa. Con
 * `useWatch` sólo se vuelve a dibujar el componente que lo usa.
 *
 * Devuelve un `watch` con la misma forma de uso (`watch()` o `watch('campo')`)
 * para no tener que reescribir cada sección.
 *
 * `deferred: true` es para vistas que sólo muestran resultados (reporte, nota,
 * recomendaciones): React las actualiza con baja prioridad y la escritura no se traba.
 */
export function useVpoValues(options: { deferred?: boolean } = {}) {
    const { control } = useFormContext<VPOData>();
    const live = useWatch({ control }) as VPOData;
    const deferred = useDeferredValue(live);
    const values = options.deferred ? deferred : live;

    const watch = useCallback(
        ((name?: keyof VPOData) => (name === undefined ? values : values[name])) as VpoWatch,
        [values]
    );

    return { values, watch };
}
