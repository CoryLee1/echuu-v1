import type { ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

type LibraryTabsProps = {
  character: ReactNode;
  motion: ReactNode;
  camera: ReactNode;
  hdr: ReactNode;
};

export function LibraryTabs({ character, motion, camera, hdr }: LibraryTabsProps) {
  return (
    <Tabs defaultValue="character" className="flex h-full flex-col">
      <TabsList className="m-2 grid grid-cols-4">
        <TabsTrigger value="character">Char</TabsTrigger>
        <TabsTrigger value="motion">Motion</TabsTrigger>
        <TabsTrigger value="camera">Camera</TabsTrigger>
        <TabsTrigger value="hdr">HDR</TabsTrigger>
      </TabsList>
      <TabsContent value="character" className="flex-1 overflow-y-auto px-2 pb-2">
        {character}
      </TabsContent>
      <TabsContent value="motion" className="flex-1 overflow-y-auto px-2 pb-2">
        {motion}
      </TabsContent>
      <TabsContent value="camera" className="flex-1 overflow-y-auto px-2 pb-2">
        {camera}
      </TabsContent>
      <TabsContent value="hdr" className="flex-1 overflow-y-auto px-2 pb-2">
        {hdr}
      </TabsContent>
    </Tabs>
  );
}
