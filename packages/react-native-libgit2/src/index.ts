import { NitroModules } from 'react-native-nitro-modules'
import type { Libgit2 as Libgit2Spec } from './specs/libgit2.nitro'

export const Libgit2 =
  NitroModules.createHybridObject<Libgit2Spec>('Libgit2')