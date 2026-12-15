export function connectD1(binding) {
  if (!binding) throw new Error('D1 binding DB is unavailable.');
  const prepare = (sql, ...values) => binding.prepare(sql).bind(...values);
  return {
    one: (sql, ...values) => prepare(sql, ...values).first(),
    all: async (sql, ...values) => (await prepare(sql, ...values).all()).results,
    exec: async (sql, ...values) => (await prepare(sql, ...values).run()).meta.changes,
    batch: commands => binding.batch(commands.map(([sql, ...values]) => prepare(sql, ...values))),
  };
}
