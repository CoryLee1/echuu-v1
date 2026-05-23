export function makeObjectUrlAsset(file: File) {
  return {
    id: `${file.name}-${file.lastModified}-${file.size}`,
    name: file.name,
    url: URL.createObjectURL(file),
  };
}
