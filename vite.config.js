import tailwind from "@tailwindcss/vite";
const allowedHosts=["4100c329eb7c8191afdd155bcc71deb1--3000--preview.chatgpt.site"];
export default {plugins:[tailwind()],server:{allowedHosts},preview:{allowedHosts}};
