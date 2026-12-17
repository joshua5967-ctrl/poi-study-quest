import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins:[tailwind()],
  server:{host:'localhost',port:5173,strictPort:true,fs:{strict:true,allow:['.']},
    proxy:{'/api':'http://127.0.0.1:8787'}},
  build:{
    sourcemap:false,
    rollupOptions:{
      input:{
        main:'index.html',
        parent:'parent/index.html',
        demo:'demo/index.html'
      }
    }
  }
})
