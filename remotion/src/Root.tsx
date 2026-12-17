import { Composition } from "remotion";
import { HeroLoop } from "./HeroLoop";
import { StoryTeaser } from "./StoryTeaser";

export function Root() {
  return (
    <>
      <Composition id="HeroLoop" component={HeroLoop} width={1920} height={1080} fps={30} durationInFrames={360} defaultProps={{ layout: "wide" as const }} />
      <Composition id="HeroLoopSquare" component={HeroLoop} width={1080} height={1080} fps={30} durationInFrames={360} defaultProps={{ layout: "square" as const }} />
      <Composition id="StoryTeaser" component={StoryTeaser} width={1080} height={1920} fps={30} durationInFrames={450} />
    </>
  );
}
