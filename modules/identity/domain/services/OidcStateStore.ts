/**
 * OIDC Login State Store — domain port.
 *
 * Contract for persisting OIDC `state` → { providerId, nonce, codeVerifier }
 * server-side with a short TTL so the authorization callback can verify CSRF
 * `state` and complete the PKCE exchange. The concrete Redis/memory
 * implementation lives in infrastructure/services/OidcStateStore.
 */

export interface OidcLoginState {
  providerId: string;
  nonce: string;
  codeVerifier?: string;
  createdAt: number;
}

export interface OidcStateStorePort {
  save(state: string, entry: OidcLoginState, ttlSeconds?: number): Promise<void>;
  /** Atomically fetch-and-delete a state entry — states are single-use. */
  consume(state: string): Promise<OidcLoginState | null>;
}
