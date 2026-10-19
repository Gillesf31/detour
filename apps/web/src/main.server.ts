import {
  bootstrapApplication,
  type BootstrapContext,
} from '@angular/platform-browser';
import { Shell } from '@bm-map/web/shell';
import { shellServerConfig } from '@bm-map/web/shell/server';

export default (context: BootstrapContext) =>
  bootstrapApplication(Shell, shellServerConfig, context);
