import * as migration_20261208_173240_initial from './20261208_173240_initial';
import * as migration_20261208_173300_seed_initial_content from './20261208_173300_seed_initial_content';

export const migrations = [
  {
    up: migration_20261208_173240_initial.up,
    down: migration_20261208_173240_initial.down,
    name: '20261208_173240_initial'
  },
  {
    up: migration_20261208_173300_seed_initial_content.up,
    down: migration_20261208_173300_seed_initial_content.down,
    name: '20261208_173300_seed_initial_content'
  },
];
