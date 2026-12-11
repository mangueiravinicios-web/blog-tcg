import * as migration_20261211_145059_inicial from './20261211_145059_inicial';

export const migrations = [
  {
    up: migration_20261211_145059_inicial.up,
    down: migration_20261211_145059_inicial.down,
    name: '20261211_145059_inicial'
  },
];
