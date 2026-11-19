import {
  bootstrapApplication,
  type BootstrapContext,
} from '@angular/platform-browser';
import { Shell } from '@detour/website/shell';
import { shellServerConfig } from '@detour/website/shell/server';

export default (context: BootstrapContext) =>
  bootstrapApplication(Shell, shellServerConfig, context);
