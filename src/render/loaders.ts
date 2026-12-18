import { RegisterSceneLoaderPlugin } from "@babylonjs/core/Loading/sceneLoader";
import { GLTFFileLoaderMetadata } from "@babylonjs/loaders/glTF/glTFFileLoader.metadata";
import { registerBuiltInGLTFExtensions } from "@babylonjs/loaders/glTF/2.0/Extensions/dynamic";
import "@babylonjs/core/Meshes/instancedMesh";

let registered = false;

export function registerGltfLoader(): void {
  if (registered) return;
  registered = true;
  RegisterSceneLoaderPlugin({
    ...GLTFFileLoaderMetadata,
    createPlugin: async (options) => {
      const { GLTFFileLoader, RegisterGLTF2Loader } = await import("@babylonjs/loaders/glTF/2.0/glTFLoader.pure");
      RegisterGLTF2Loader();
      return new GLTFFileLoader(options[GLTFFileLoaderMetadata.name]);
    },
  });
  registerBuiltInGLTFExtensions();
}
