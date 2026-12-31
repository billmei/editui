import { defineConfig } from 'wxt';

export default defineConfig({
  outDir: 'output',
  modules: ['@wxt-dev/module-react'],
  manifest: ({ browser, command }) => ({
    name: 'EditUI',
    description: 'Point at your UI. Tell your coding agent what to change.',
    permissions: ['storage'],
    // Blocks every outbound request from the background worker. Dev builds need a socket for live reload.
    ...(command === 'build' && {
      content_security_policy: {
        extension_pages: "default-src 'none'; script-src 'self'; connect-src 'none'",
      },
    }),
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'editui@editui.app',
          strict_min_version: '128.0',
          data_collection_permissions: {
            required: ['none'],
          },
        },
      },
    }),
    action: {
      default_title: 'Toggle EditUI (Ctrl+Shift+E)',
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    commands: {
      'toggle-edit-mode': {
        suggested_key: {
          default: 'Ctrl+Shift+E',
          mac: 'Command+Shift+E',
        },
        description: 'Toggle Edit Mode',
      },
    },
  }),
});
