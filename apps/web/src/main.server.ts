import {
  bootstrapApplication,
  type BootstrapContext,
} from '@angular/platform-browser';
import { Shell } from '@detour/web/shell';
import { shellServerConfig } from '@detour/web/shell/server';

export default (context: BootstrapContext) =>
  bootstrapApplication(Shell, shellServerConfig, context);
