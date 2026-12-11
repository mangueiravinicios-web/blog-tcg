import * as migration_20261211_160655_inicial from './20261211_160655_inicial';

export const migrations = [
  {
    up: migration_20261211_160655_inicial.up,
    down: migration_20261211_160655_inicial.down,
    name: '20261211_160655_inicial'
  },
];
