-- El bot deja de filtrar por palabra: solo todos, ninguno o por institución.
DELETE FROM filtros WHERE tipo = 'palabra';
UPDATE suscriptores SET modo = 'todos'
  WHERE modo = 'filtros' AND chat_id NOT IN (SELECT chat_id FROM filtros);
