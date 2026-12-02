// Utilidades compartidas entre App y GoalCard.
// Así la lógica de temporadas y fotos vive en un solo lugar.

export const FOTO_AUTOGOL = 'images/autogol.jpg';
export const FOTO_DEFAULT = 'images/default.jpg';

// "dd/mm/aaaa" -> Date
export const parseFecha = (fechaStr) => {
  const [dia, mes, anio] = fechaStr.split('/').map(Number);
  return new Date(anio, mes - 1, dia);
};

// "90+3" -> 90.03 (para ordenar dentro del partido)
export const parseMinuto = (minutoStr) => {
  const str = String(minutoStr);
  if (str.includes('+')) {
    const [base, extra] = str.split('+').map(Number);
    return base + extra / 100;
  }
  return Number(str);
};

// Julio en adelante = arranca temporada nueva (Apertura / Leagues Cup)
// "15/08/2025" -> "20252026"   |   "10/02/2026" -> "20252026"
export const obtenerCarpetaTemporada = (fechaStr) => {
  if (!fechaStr) return '';
  const [, mes, anio] = fechaStr.split('/').map(Number);
  return mes >= 7 ? `${anio}${anio + 1}` : `${anio - 1}${anio}`;
};

// Ruta final de la foto:
//   AUTOGOL           -> images/autogol.jpg (siempre la misma)
//   cualquier otro    -> images/<temporada>/<archivo>.jpg
export const obtenerRutaFoto = (rutaOriginal, fechaStr, tipo) => {
  if (tipo === 'AUTOGOL') return FOTO_AUTOGOL;
  if (!rutaOriginal || !fechaStr) return rutaOriginal || FOTO_DEFAULT;
  const nombreArchivo = rutaOriginal.split('/').pop();
  return `images/${obtenerCarpetaTemporada(fechaStr)}/${nombreArchivo}`;
};

// Busca el nombre de archivo del jugador en cualquier gol suyo
// y lo arma con la carpeta de la temporada de `fechaReferencia`.
// Sirve para asistidores que no han anotado en el filtro actual.
export const rutaFotoJugador = (nombre, fechaReferencia, todosLosGoles) => {
  const registro = todosLosGoles.find(
    (g) => g.nombre === nombre && g.tipo !== 'AUTOGOL' && g.foto
  );
  if (!registro) return FOTO_DEFAULT;
  return obtenerRutaFoto(registro.foto, fechaReferencia);
};

// Para <img onError>: si la foto no existe en esa carpeta, pone la default
export const fotoFallback = (e) => {
  e.currentTarget.onerror = null; // evita bucle si default.jpg también falla
  e.currentTarget.src = FOTO_DEFAULT;
};

// ─────────────────────────── Ranking ───────────────────────────

// Momento exacto de un gol: fecha + minuto (incluye tiempo agregado).
// Sirve para saber quién llegó primero a cierta cifra.
export const momento = (gol) =>
  parseFecha(gol.fecha).getTime() + parseMinuto(gol.minuto) * 60000;

/**
 * Construye un ranking ordenado a partir de una lista de goles.
 *
 * @param goles          lista de goles (ya filtrada por temporada/competencia)
 * @param obtenerNombre  función que dice a quién se le cuenta cada gol
 *                       (devolver null/'' para no contarlo)
 *
 * Criterios de orden:
 *   1. Más goles/asistencias
 *   2. Desempate: quien llegó primero a esa cifra
 *      (su último registro es el más antiguo: fecha y luego minuto)
 *   3. Orden alfabético, solo para que el resultado sea siempre el mismo
 *
 * Cada elemento trae:
 *   nombre, total, ultimo (el gol con el que llegó a su cifra),
 *   orden (1, 2, 3... jerarquía sin empates),
 *   posicion (1, 1, 3... posición compartida por cantidad),
 *   empatado (true si comparte cantidad con alguien)
 */
export const construirRanking = (goles, obtenerNombre) => {
  const mapa = {};

  goles.forEach((gol) => {
    const nombre = obtenerNombre(gol);
    if (!nombre) return;

    const t = momento(gol);
    const actual = mapa[nombre];

    if (!actual) {
      mapa[nombre] = { nombre, total: 1, ultimo: gol, ultimoMomento: t };
    } else {
      actual.total += 1;
      if (t > actual.ultimoMomento) {
        actual.ultimo = gol;
        actual.ultimoMomento = t;
      }
    }
  });

  const ordenado = Object.values(mapa).sort(
    (a, b) =>
      b.total - a.total ||
      a.ultimoMomento - b.ultimoMomento ||
      a.nombre.localeCompare(b.nombre, 'es')
  );

  ordenado.forEach((item, i) => {
    const anterior = ordenado[i - 1];
    const siguiente = ordenado[i + 1];
    item.orden = i + 1;
    item.posicion = anterior && anterior.total === item.total ? anterior.posicion : i + 1;
    item.empatado =
      (anterior && anterior.total === item.total) ||
      (siguiente && siguiente.total === item.total) ||
      false;
  });

  return ordenado;
};

// Atajos para los dos rankings que usa la app
export const rankingGoleadores = (goles) =>
  construirRanking(goles, (g) => (g.tipo !== 'AUTOGOL' ? g.nombre : null));

export const rankingAsistidores = (goles) =>
  construirRanking(goles, (g) => g.asistio);