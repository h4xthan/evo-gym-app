export const LETRAS_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function ordenarLetrasDias(dias = []) {
  return LETRAS_DIAS.filter((letra) => dias.includes(letra));
}

const DIAS = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
const MESES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

export function saludo(fecha = new Date()) {
  const hora = fecha.getHours();
  if (hora < 12) return 'BUENOS DÍAS';
  if (hora < 19) return 'BUENAS TARDES';
  return 'BUENAS NOCHES';
}

export function fechaLarga(fecha = new Date()) {
  return `${DIAS[fecha.getDay()]}, ${fecha.getDate()} DE ${MESES[fecha.getMonth()]}`;
}

export function fechaCorta(valor) {
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')} ${MESES[d.getMonth()].slice(0, 3)}`;
}

export function numero(valor) {
  return new Intl.NumberFormat('es-MX').format(Math.round(Number(valor) || 0));
}

export function dosDigitos(n) {
  return String(n).padStart(2, '0');
}

export function cronometro(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  return `${dosDigitos(Math.floor(s / 60))}:${dosDigitos(s % 60)}`;
}

export function primerNombre(nombre = '') {
  return String(nombre).split(' ')[0] || '';
}
