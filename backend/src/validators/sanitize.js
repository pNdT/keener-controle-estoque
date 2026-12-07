const UNSAFE_INPUT_REGEX = /(<[^>]*>|javascript:|on\w+\s*=|\0)/i;

function isSafeText(value) {
  if (typeof value !== 'string') return true;
  return !UNSAFE_INPUT_REGEX.test(value);
}

const UNSAFE_TEXT_MESSAGE =
  'Conteúdo inválido: tags HTML, scripts ou caracteres de controle não são permitidos.';

module.exports = {
  isSafeText,
  UNSAFE_TEXT_MESSAGE,
};
