import * as migration_20261208_173240_initial from './20261208_173240_initial';
import * as migration_20261208_173250_media_static_src from './20261208_173250_media_static_src';
import * as migration_20261208_173300_seed_initial_content from './20261208_173300_seed_initial_content';
import * as migration_20261209_040000_fill_portfolio_media from './20261209_040000_fill_portfolio_media';
import * as migration_20261209_065622_blob_object_key from './20261209_065622_blob_object_key';
import * as migration_20261214_055017_updates_releases from './20261214_055017_updates_releases';
import * as migration_20261214_055100_seed_releases from './20261214_055100_seed_releases';
import * as migration_20261214_055200_header_updates_link from './20261214_055200_header_updates_link';
import * as migration_20261215_123000_seed_releases_v1_9 from './20261215_123000_seed_releases_v1_9';
import * as migration_20261222_040000_case_study_v1_9 from './20261222_040000_case_study_v1_9';
import * as migration_20261224_010000_case_study_shots from './20261224_010000_case_study_shots';
import * as migration_20261226_101522_cms_user_roles from './20261226_101522_cms_user_roles';
import * as migration_20270102_010000_seed_release_v1_10 from './20270102_010000_seed_release_v1_10';

export const migrations = [
  {
    up: migration_20261208_173240_initial.up,
    down: migration_20261208_173240_initial.down,
    name: '20261208_173240_initial',
  },
  {
    up: migration_20261208_173250_media_static_src.up,
    down: migration_20261208_173250_media_static_src.down,
    name: '20261208_173250_media_static_src',
  },
  {
    up: migration_20261208_173300_seed_initial_content.up,
    down: migration_20261208_173300_seed_initial_content.down,
    name: '20261208_173300_seed_initial_content',
  },
  {
    up: migration_20261209_040000_fill_portfolio_media.up,
    down: migration_20261209_040000_fill_portfolio_media.down,
    name: '20261209_040000_fill_portfolio_media',
  },
  {
    up: migration_20261209_065622_blob_object_key.up,
    down: migration_20261209_065622_blob_object_key.down,
    name: '20261209_065622_blob_object_key',
  },
  {
    up: migration_20261214_055017_updates_releases.up,
    down: migration_20261214_055017_updates_releases.down,
    name: '20261214_055017_updates_releases',
  },
  {
    up: migration_20261214_055100_seed_releases.up,
    down: migration_20261214_055100_seed_releases.down,
    name: '20261214_055100_seed_releases',
  },
  {
    up: migration_20261214_055200_header_updates_link.up,
    down: migration_20261214_055200_header_updates_link.down,
    name: '20261214_055200_header_updates_link',
  },
  {
    up: migration_20261215_123000_seed_releases_v1_9.up,
    down: migration_20261215_123000_seed_releases_v1_9.down,
    name: '20261215_123000_seed_releases_v1_9',
  },
  {
    up: migration_20261222_040000_case_study_v1_9.up,
    down: migration_20261222_040000_case_study_v1_9.down,
    name: '20261222_040000_case_study_v1_9',
  },
  {
    up: migration_20261224_010000_case_study_shots.up,
    down: migration_20261224_010000_case_study_shots.down,
    name: '20261224_010000_case_study_shots',
  },
  {
    up: migration_20261226_101522_cms_user_roles.up,
    down: migration_20261226_101522_cms_user_roles.down,
    name: '20261226_101522_cms_user_roles',
  },
  {
    up: migration_20270102_010000_seed_release_v1_10.up,
    down: migration_20270102_010000_seed_release_v1_10.down,
    name: '20270102_010000_seed_release_v1_10',
  },
];
