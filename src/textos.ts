/**
 * TEXTOS DEL BOT DE TELEGRAM
 *
 * Este es el único archivo que hace falta tocar para cambiar lo que dice el bot.
 *
 * Cómo editar:
 * - Cambiá solo lo que está entre comillas invertidas  `así`.
 * - No borres las comillas invertidas ni la coma del final de cada línea.
 * - <b>texto</b> pone el texto en negrita.
 * - <a href="https://...">texto</a> es un enlace.
 * - Lo que está entre llaves, como {cantidad}, lo completa el bot. Dejalo igual.
 * - Para un salto de línea, simplemente pasá a la línea siguiente dentro de las comillas.
 * - No uses el signo $ seguido de una llave.
 *
 * Al guardar en GitHub, la revisión automática comprueba que el archivo esté bien
 * y Cloudflare publica el cambio en uno o dos minutos.
 */

/** Completa las llaves de un texto, por ejemplo {cantidad}. */
export function rellenar(texto: string, valores: Readonly<Record<string, string | number>>): string {
  return texto.replace(/\{(\w+)\}/g, (original, clave: string) =>
    clave in valores ? String(valores[clave]) : original,
  );
}

export const TEXTOS = {
  // ─── Menú del bot (botón "Menú" en Telegram) ───
  menuAvisos: `Mis avisos`,
  menuSiguiendo: `Concursos que sigo`,
  menuAyuda: `Ayuda`,

  // ─── Descripción del bot (cuadro "¿Qué puede hacer este bot?") ───
  // Sin formato. La dirección escrita completa se vuelve un enlace.
  descripcion: `Te aviso cada concurso público nuevo publicado en Paraguay Concursa (https://paraguayconcursa.mef.gov.py), con la opción de elegir instituciones.`,
  descripcionCorta: `Avisos de concursos públicos de Paraguay.`,

  // ─── Bienvenida (primer /start) ───
  bienvenida: `<b>Hola. Soy el bot de Concursos PY.</b>

Te aviso cada concurso público nuevo que se publica en <a href="https://paraguayconcursa.mef.gov.py">Paraguay Concursa</a>. Por ahora vas a recibir todos.

Elegí abajo qué avisos querés recibir. Podés cambiarlo cuando quieras desde el menú, en Mis avisos.`,

  // ─── Mis avisos ───
  avisosTitulo: `<b>Tus avisos</b>`,
  avisosTodos: `Ahora recibís <b>todos</b> los concursos nuevos.`,
  avisosNinguno: `Ahora <b>no recibís ningún aviso</b>.`,
  avisosUnaInstitucion: `Ahora recibís solo los concursos de <b>1 institución</b>.`,
  avisosVariasInstituciones: `Ahora recibís solo los concursos de <b>{cantidad} instituciones</b>.`,
  avisosElegi: `Elegí una opción.`,
  botonTodos: `Todos los concursos`,
  botonPorInstitucion: `Por institución`,
  botonNinguno: `Ninguno`,
  confirmaTodos: `Vas a recibir todos los concursos`,
  confirmaNinguno: `No vas a recibir avisos`,
  confirmaPorInstitucion: `Marcá las instituciones que te interesan`,

  // ─── Lista de instituciones ───
  institucionesTitulo: `<b>Elegí las instituciones</b>`,
  institucionesExplicacion: `Tocá una para marcarla o desmarcarla. Vas a recibir los concursos de las que tengan ✅. Si no marcás ninguna, seguís recibiendo todos.`,
  institucionesPie: `Marcadas {marcadas} · Página {pagina} de {paginas}`,
  institucionesVacia: `Todavía no hay instituciones cargadas. Probá de nuevo más tarde.`,
  institucionAgregada: `Institución agregada`,
  institucionQuitada: `Institución quitada`,
  institucionNoEncontrada: `No encontré esa institución`,
  limiteInstituciones: `Llegaste al máximo de {maximo} instituciones`,
  botonAnterior: `« Anterior`,
  botonSiguiente: `Siguiente »`,
  botonListo: `Listo`,

  // ─── Concursos que sigo ───
  siguiendoTitulo: `<b>Concursos que seguís</b>`,
  siguiendoVacio: `No seguís ningún concurso. En cada aviso podés tocar <b>Seguir este concurso</b>.`,
  botonDejarDeSeguir: `Dejar de seguir ID {id}`,
  seguir: `Listo. Te aviso las prórrogas y los cambios de estado de este concurso.`,
  dejar: `Dejaste de seguir este concurso.`,
  limiteSeguimientos: `Llegaste al máximo de {maximo} concursos seguidos. Dejá alguno en Concursos que sigo.`,
  concursoInexistente: `No encontré ese concurso.`,
  seguirYSuscribir: `También te voy a avisar cada concurso nuevo. En el menú, Mis avisos, elegís qué recibir.`,

  // ─── Ayuda ───
  ayuda: `<b>Concursos PY</b>
Te aviso los concursos públicos nuevos de <a href="https://paraguayconcursa.mef.gov.py">Paraguay Concursa</a>.

En cada aviso podés tocar <b>Seguir este concurso</b> para enterarte de prórrogas y cambios de estado.

Servicio independiente, no oficial.`,
  botonPrivacidad: `Privacidad`,
  botonBorrarDatos: `Borrar mis datos`,

  // ─── Privacidad ───
  privacidad: `<b>Privacidad</b>

Guardo solo lo necesario para avisarte. El identificador de este chat, las instituciones que elegís y los concursos que seguís. No guardo tu nombre, tu número ni tus mensajes.

Si borrás tus datos o bloqueás el bot, borro todo al instante.

El código es abierto y se puede revisar en https://github.com/alexisdickpy/concursos-py`,

  // ─── Borrar mis datos ───
  bajaConfirmar: `¿Seguro que querés borrar tus datos? Vas a dejar de recibir avisos y se borran tus instituciones y los concursos que seguís.`,
  botonBajaSi: `Sí, borrar todo`,
  botonBajaNo: `Cancelar`,
  baja: `Listo. Borré tu suscripción, tus instituciones y tus seguimientos. Si querés volver, escribí /start.`,
  bajaCancelada: `No se borró nada.`,

  // ─── Otros ───
  noEntendi: `No entendí. Usá el botón Menú para ver las opciones.`,
  opcionNoDisponible: `Opción no disponible`,
  listo: `Listo`,

  // ─── Avisos de concursos (canal y bot) ───
  // Línea final de cada aviso. {url} es el enlace a la ficha del concurso.
  fuenteAviso: `Fuente <a href="{url}">Paraguay Concursa</a> (MEF).`,
  // Aviso de independencia de la API de datos abiertos.
  avisoIndependencia: `Servicio independiente, no oficial.`,
  nuevoConcurso: `<b>Nuevo concurso</b>`,
  prorroga: `<b>Prórroga de un concurso que seguís</b>`,
  novedad: `<b>Novedad de un concurso que seguís</b>`,
  botonVerEnPortal: `Ver en Paraguay Concursa`,
  botonSeguirConcurso: `Seguir este concurso`,
  botonSeguirEnBot: `Seguir en el bot`,
  botonDejarSeguirConcurso: `Dejar de seguir`,
} as const;
