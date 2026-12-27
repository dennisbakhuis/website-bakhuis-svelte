type Env = Record<string, string | undefined>;

/**
 * Stand-in for `$app/env/private` or `$app/env/public` in a `vi.mock` factory.
 *
 * Vitest throws when a mocked module lacks an export the code imports. This
 * reports every name as present, so a variable a test leaves out reads as
 * `undefined`, like an unset one does on a real server. Changes to `values`
 * stay visible.
 */
export function envModule(values: Env): Env {
  return new Proxy(values, {
    has: (_, key) => key !== 'then',
  });
}
