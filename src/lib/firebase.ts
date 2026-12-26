import {getApp, getApps, initializeApp} from 'firebase/app';
import {GoogleAuthProvider, getAuth} from 'firebase/auth';
import {getDatabase} from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyA8L2VuvDe0Ar_9JkCMSG9_kxDB6vj9BLo',
  authDomain: 'cyber-war-layon-dev.firebaseapp.com',
  databaseURL: 'https://cyber-war-layon-dev-default-rtdb.firebaseio.com',
  projectId: 'cyber-war-layon-dev',
  storageBucket: 'cyber-war-layon-dev.firebasestorage.app',
  messagingSenderId: '760362712382',
  appId: '1:760362712382:web:0002dc4140536b58e7406f',
};

// Singleton initialization so Auth and RTDB are initialized exactly once
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

export function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as {code?: unknown}).code;
    if (typeof code === 'string') return code;
  }
  return '';
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = getFirebaseErrorCode(err);
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Janela de login fechada antes de concluir. Você pode tentar de novo ou continuar como convidado.';
    case 'auth/cancelled-popup-request':
      return 'Solicitação de login anterior cancelada. Tente novamente.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou o popup de login. Tentando redirecionamento...';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não está autorizado no Firebase Authentication. No app publicado (cyber-war-layon-dev.vercel.app) o login funciona normalmente; aqui você pode continuar como convidado.';
    case 'auth/network-request-failed':
      return 'Sem conexão para entrar com Google agora. Continue jogando offline como convidado.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Login via popup indisponível neste navegador. Tentando redirecionamento...';
    case 'auth/account-exists-with-different-credential':
      return 'Este e-mail já está vinculado a outro método de acesso.';
    default:
      return code
        ? `Não foi possível entrar com Google (${code}). Você pode continuar como convidado.`
        : 'Não foi possível entrar com Google agora. Você pode continuar como convidado.';
  }
}

export function formatFirebaseDbError(err: unknown): string {
  const code = getFirebaseErrorCode(err);
  if (code === 'PERMISSION_DENIED' || String(err).includes('PERMISSION_DENIED')) {
    return 'Permissão negada no Realtime Database. Verifique se você está logado e as regras do banco.';
  }
  return 'Falha temporária ao sincronizar com a nuvem. Seu progresso local continua salvo.';
}
