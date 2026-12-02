import React, { useMemo, useState } from 'react';
import GoalCard from './components/GoalCard';
import FilterDropdown from './components/FilterDropdown';
import golesData from './goles.json';
import {
  parseFecha,
  parseMinuto,
  obtenerCarpetaTemporada,
  obtenerRutaFoto,
  rutaFotoJugador,
  fotoFallback,
  FOTO_DEFAULT,
  rankingGoleadores,
  rankingAsistidores,
} from './utils';
import './App.css';

const generarMenuDinamico = (data) => {
  const seasonsMap = {};

  data.forEach(gol => {
    const carpeta = obtenerCarpetaTemporada(gol.fecha);
    const anioInicio = carpeta.substring(0, 4);
    const anioFin = carpeta.substring(4, 8);

    if (!seasonsMap[carpeta]) {
      seasonsMap[carpeta] = {
        label: `Temporada ${anioInicio}-${anioFin}`,
        value: `${carpeta}-ALL`,
        temporadaFolder: carpeta,
        anioInicio: parseInt(anioInicio, 10),
        competitions: {}
      };
    }

    const baseComp = gol.competencia;
    const golDate = parseFecha(gol.fecha).getTime();
    const comps = seasonsMap[carpeta].competitions;

    if (!comps[baseComp]) {
      let displayLabel = baseComp;
      if (baseComp.includes('Apertura')) {
        displayLabel = `Liga MX - Apertura ${anioInicio}`;
      } else if (baseComp.includes('Clausura')) {
        displayLabel = `Liga MX - Clausura ${anioFin}`;
      }

      comps[baseComp] = {
        label: displayLabel,
        value: `${carpeta}-${baseComp.replace(/[^a-zA-Z0-9]/g, '')}`,
        temporadaFolder: carpeta,
        keyword: baseComp,
        maxDate: golDate
      };
    } else if (golDate > comps[baseComp].maxDate) {
      comps[baseComp].maxDate = golDate;
    }
  });

  const sortedSeasons = Object.values(seasonsMap).sort((a, b) => b.anioInicio - a.anioInicio);
  const menuFinal = [{ label: "Mostrar Histórico Completo", value: "TODO", isAction: true }];

  sortedSeasons.forEach(season => {
    const sortedComps = Object.values(season.competitions).sort((a, b) => b.maxDate - a.maxDate);
    menuFinal.push({
      label: season.label,
      value: season.value,
      temporadaFolder: season.temporadaFolder,
      subOptions: sortedComps
    });
  });

  return menuFinal;
};

const opcionesMenuDinamicas = generarMenuDinamico(golesData);

function App() {
  const [filtroActual, setFiltroActual] = useState(opcionesMenuDinamicas[1] || opcionesMenuDinamicas[0]);

  const golesFiltrados = useMemo(() => {
    if (filtroActual.value === 'TODO') return [...golesData];

    return golesData.filter((gol) => {
      const coincideTemporada = obtenerCarpetaTemporada(gol.fecha) === filtroActual.temporadaFolder;
      if (filtroActual.keyword) {
        return coincideTemporada && gol.competencia === filtroActual.keyword;
      }
      return coincideTemporada;
    });
  }, [filtroActual]);

  const stats = useMemo(() => {
    // Rankings completos (ya con desempate). Quedan listos para el futuro "Top".
    const goleadores = rankingGoleadores(golesFiltrados);
    const asistidores = rankingAsistidores(golesFiltrados);

    const topGoleador = goleadores[0];
    const topAsistidor = asistidores[0];

    // `ultimo` es su gol/asistencia más reciente dentro del filtro,
    // así la foto sale de la carpeta de esa temporada.
    const fotoGoleador = topGoleador
      ? obtenerRutaFoto(topGoleador.ultimo.foto, topGoleador.ultimo.fecha)
      : FOTO_DEFAULT;

    const fotoAsistidor = topAsistidor
      ? rutaFotoJugador(topAsistidor.nombre, topAsistidor.ultimo.fecha, golesData)
      : FOTO_DEFAULT;

    const nombreCompletoG = topGoleador?.nombre ?? 'N/A';
    const nombreCompletoA = topAsistidor?.nombre ?? 'N/A';

    return {
      total: golesFiltrados.length,
      rankingGoleadores: goleadores,
      rankingAsistidores: asistidores,
      goleador: {
        nombreCompleto: nombreCompletoG,
        nombre: nombreCompletoG.split(' ').pop(),
        goles: topGoleador?.total ?? 0,
        empatado: topGoleador?.empatado ?? false,
        foto: fotoGoleador
      },
      asistidor: {
        nombreCompleto: nombreCompletoA,
        nombre: nombreCompletoA.split(' ').pop(),
        asistencias: topAsistidor?.total ?? 0,
        empatado: topAsistidor?.empatado ?? false,
        foto: fotoAsistidor
      }
    };
  }, [golesFiltrados]);

  const partidosAgrupados = useMemo(() => {
    const golesOrdenados = [...golesFiltrados].sort((a, b) => {
      const fechaA = parseFecha(a.fecha).getTime();
      const fechaB = parseFecha(b.fecha).getTime();
      if (fechaA !== fechaB) return fechaB - fechaA;
      return parseMinuto(b.minuto) - parseMinuto(a.minuto);
    });

    const grupos = [];
    let partidoActualKey = "";

    golesOrdenados.forEach((gol) => {
      const llavePartido = `${gol.fecha}-${gol.partido}`;
      if (llavePartido !== partidoActualKey) {
        grupos.push({
          id: llavePartido,
          fecha: gol.fecha,
          nombrePartido: gol.partido,
          goles: [gol]
        });
        partidoActualKey = llavePartido;
      } else {
        grupos[grupos.length - 1].goles.push(gol);
      }
    });

    return grupos;
  }, [golesFiltrados]);

  return (
    <div className="App">
      <header className="App-header">
        <h1>Historial de Goles</h1>
      </header>

      <div className="App-subheader">
        <div className="subheader-content">

          <div className="subheader-filters">
            <FilterDropdown
              opciones={opcionesMenuDinamicas}
              valorSeleccionado={filtroActual}
              onSeleccionar={(seleccion) => setFiltroActual(seleccion)}
            />
            <div className="stat-total-rect">
              <span className="number">{stats.total}</span>
              <span className="label">Goles</span>
            </div>
          </div>

          <div className="subheader-stats">

            <div className="stat-pill-circular with-tooltip" data-tooltip={stats.goleador.nombreCompleto}>
              <img
                key={stats.goleador.foto}
                src={stats.goleador.foto}
                alt="Goleador"
                className="stat-photo-circle"
                onError={fotoFallback}
              />
              <div className="stat-info">
                <span className="label">Goleador</span>
                <div className="name-val">
                  {stats.goleador.nombre} <span className="stat-number">{stats.goleador.goles}</span>
                </div>
              </div>
            </div>

            <div className="stat-pill-circular with-tooltip" data-tooltip={stats.asistidor.nombreCompleto}>
              <img
                key={stats.asistidor.foto}
                src={stats.asistidor.foto}
                alt="Asistidor"
                className="stat-photo-circle"
                onError={fotoFallback}
              />
              <div className="stat-info">
                <span className="label">Asistidor</span>
                <div className="name-val">
                  {stats.asistidor.nombre} <span className="stat-number">{stats.asistidor.asistencias}</span>
                </div>
              </div>
            </div>

            <button className="btn-pro-circle with-tooltip" data-tooltip="Ver estadísticas detalladas">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </button>

          </div>

        </div>
      </div>

      <main>
        <div className="matches-container">
          {partidosAgrupados.map((partido, index) => {
            const bgClass = index % 2 === 0 ? 'bg-gris-tenue' : 'bg-blanco-roto';
            return (
              <div key={partido.id} className={`match-section ${bgClass}`}>
                <div className="cards-wrapper">
                  {partido.goles.map((gol) => (
                    <GoalCard key={gol.id} data={gol} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <footer className="App-footer">
        <p>&copy; {new Date().getFullYear()} Idolmastercode – Proyecto Chivas. Todos los derechos reservados.</p>
      </footer>
    </div>
  );
}

export default App;