import * as migration_20261211_160655_inicial from './20261211_160655_inicial';
import * as migration_20261211_162856_pautas from './20261211_162856_pautas';
import * as migration_20261211_172752_redes_sociais from './20261211_172752_redes_sociais';
import * as migration_20261212_100000_caixa_duet from './20261212_100000_caixa_duet';
import * as migration_20261212_100100_rls_blog from './20261212_100100_rls_blog';
import * as migration_20261214_120000_vitrine_afiliados from './20261214_120000_vitrine_afiliados';
import * as migration_20261212_120035_prefixo_s3 from './20261212_120035_prefixo_s3';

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
    name: '20261211_172752_redes_sociais',
  },
  {
    up: migration_20261212_100000_caixa_duet.up,
    down: migration_20261212_100000_caixa_duet.down,
    name: '20261212_100000_caixa_duet',
  },
  {
    up: migration_20261212_100100_rls_blog.up,
    down: migration_20261212_100100_rls_blog.down,
    name: '20261212_100100_rls_blog',
  },
  {
    up: migration_20261212_120035_prefixo_s3.up,
    down: migration_20261212_120035_prefixo_s3.down,
    name: '20261212_120035_prefixo_s3'
  },,
  {
    up: migration_20261214_120000_vitrine_afiliados.up,
    down: migration_20261214_120000_vitrine_afiliados.down,
    name: '20261214_120000_vitrine_afiliados',
  },
];
