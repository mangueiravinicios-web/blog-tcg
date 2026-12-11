import * as migration_20261211_160655_inicial from './20261211_160655_inicial';
import * as migration_20261211_162856_pautas from './20261211_162856_pautas';
import * as migration_20261211_172752_redes_sociais from './20261211_172752_redes_sociais';

export const migrations = [
  {
    up: migration_20261211_160655_inicial.up,
    down: migration_20261211_160655_inicial.down,
    name: '20261211_160655_inicial',
  },
  {
    up: migration_20261211_162856_pautas.up,
    down: migration_20261211_162856_pautas.down,
    name: '20261211_162856_pautas',
  },
  {
    up: migration_20261211_172752_redes_sociais.up,
    down: migration_20261211_172752_redes_sociais.down,
    name: '20261211_172752_redes_sociais'
  },
];
