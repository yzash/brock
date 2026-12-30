import mark from '@bri/brand/mark.svg?raw';

/** The company mark, from our own file in packages/brand. Takes the colour of the text around it. */
export const Mark = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={`block *:h-full *:w-auto ${className ?? ''}`}
    dangerouslySetInnerHTML={{ __html: mark }}
  />
);
