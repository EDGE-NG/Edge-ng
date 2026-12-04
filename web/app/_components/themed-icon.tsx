import Image from "next/image";

export default function ThemedIcon({ src, size }: { src: string; size: number }) {
  return (
    <>
      <Image className="theme-icon-dark" src={`${src}-dark.svg`} width={size} height={size} alt="" loading="eager" />
      <Image className="theme-icon-light" src={`${src}-light.svg`} width={size} height={size} alt="" loading="eager" />
    </>
  );
}
