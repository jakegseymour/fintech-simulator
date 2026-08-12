import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // Substituted at build time, not read at runtime. Lets a deployed page
    // report which build it came from.
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
