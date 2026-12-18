// Cofre local (ESP-13/LGPD): cifra em repouso do estado salvo no
// navegador. AES-GCM 256 com chave NÃO extraível guardada no IndexedDB
// do aparelho — o localStorage guarda só o texto cifrado. Protege contra
// leitura casual do perfil/backup; não substitui a segurança do aparelho
// desbloqueado (quem roda código na página lê o estado em memória).
// Sem WebCrypto/IndexedDB (ambiente de teste, contexto inseguro), devolve
// o texto como está para o app nunca perder o estado (degradação A10),
// e o legado em claro é migrado na primeira gravação.
const enc = new TextEncoder();
const dec = new TextDecoder();

function paraB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
function deB64(s) {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function ehCifrado(bruto) {
  try {
    const o = JSON.parse(bruto);
    return Boolean(o) && o.__cofre === 1 && typeof o.iv === 'string' && typeof o.ct === 'string';
  } catch { return false; }
}

export async function cifrarComChave(chave, texto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, enc.encode(texto));
  return JSON.stringify({ __cofre: 1, iv: paraB64(iv), ct: paraB64(ct) });
}

export async function decifrarComChave(chave, bruto) {
  const o = JSON.parse(bruto);
  const claro = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: deB64(o.iv) }, chave, deB64(o.ct));
  return dec.decode(claro);
}

function chaveDoAparelho(dbNome) {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined' || !crypto?.subtle) {
      reject(new Error('WebCrypto/IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(dbNome, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('chaves');
    req.onerror = () => reject(req.error ?? new Error('IndexedDB falhou'));
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('chaves', 'readwrite');
      const store = tx.objectStore('chaves');
      const get = store.get('principal');
      get.onsuccess = async () => {
        if (get.result) { resolve(get.result); return; }
        try {
          const chave = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
          store.put(chave, 'principal');
          tx.oncomplete = () => resolve(chave);
          tx.onerror = () => reject(tx.error ?? new Error('IndexedDB falhou'));
        } catch (e) { reject(e); }
      };
      get.onerror = () => reject(get.error ?? new Error('IndexedDB falhou'));
    };
  });
}

export async function cifrarTexto(texto, dbNome) {
  try {
    return await cifrarComChave(await chaveDoAparelho(dbNome), texto);
  } catch { return texto; }
}

export async function decifrarTexto(bruto, dbNome) {
  if (!ehCifrado(bruto)) return null;
  try {
    return await decifrarComChave(await chaveDoAparelho(dbNome), bruto);
  } catch { return null; }
}
