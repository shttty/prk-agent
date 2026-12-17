import type { ArtifactPlatform, ArtifactReference } from "../../artifacts/store/store-types.ts";
import type { AssetProgress, TargetLease } from "../../target-channel/lease/lease-types.ts";
import type { RemoteExtensionArtifacts } from "../bundle/bundle-types.ts";

export type RemoteExtensionArtifactSource = RemoteExtensionArtifacts | ((platform: ArtifactPlatform) => Promise<RemoteExtensionArtifacts>);

export type ArtifactTarget =
  | { kind: "tool"; name: string }
  | { kind: "binary" | "tar"; artifact: ArtifactReference };

export interface DeploymentContext {
  lease: TargetLease;
  onProgress?: (progress: AssetProgress) => void;
  storeDir: string;
  target: { system: string; machine: string };
  binChunkBytes: number;
}

export interface DeploymentArtifact {
  name: string;
  version?: string;
  kind: "binary" | "tar" | "tool";
  sha256: string;
  size: number;
  path: string;
  cached: boolean;
}
