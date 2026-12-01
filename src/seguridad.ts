/** Comparación de secretos en tiempo constante. */
export function igualSeguro(recibido: string, esperado: string): boolean {
  const codificador = new TextEncoder();
  const a = codificador.encode(recibido);
  const b = codificador.encode(esperado);
  let diferencia = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diferencia |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return b.length > 0 && diferencia === 0;
}
