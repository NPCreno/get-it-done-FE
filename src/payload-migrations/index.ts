import * as migration_20261208_173240_initial from './20261208_173240_initial';
import * as migration_20261208_173250_media_static_src from './20261208_173250_media_static_src';
import * as migration_20261208_173300_seed_initial_content from './20261208_173300_seed_initial_content';
import * as migration_20261209_040000_fill_portfolio_media from './20261209_040000_fill_portfolio_media';

export const migrations = [
  {
    up: migration_20261208_173240_initial.up,
    down: migration_20261208_173240_initial.down,
    name: '20261208_173240_initial'
  },
  {
    up: migration_20261208_173250_media_static_src.up,
    down: migration_20261208_173250_media_static_src.down,
    name: '20261208_173250_media_static_src'
  },
  {
    up: migration_20261208_173300_seed_initial_content.up,
    down: migration_20261208_173300_seed_initial_content.down,
    name: '20261208_173300_seed_initial_content'
  },
  {
    up: migration_20261209_040000_fill_portfolio_media.up,
    down: migration_20261209_040000_fill_portfolio_media.down,
    name: '20261209_040000_fill_portfolio_media'
  },
];
