import React, { useState, useRef, useEffect, useCallback } from 'react';

export function useHorizontalDragScroll(ref: React.RefObject<HTMLDivElement | null>, move: (delta: number) => void, ownerKey: string) {
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    hasMoved: false,
    suppressClick: false
  });

  useEffect(() => {
    const ownerWindow = ref.current?.ownerDocument.defaultView || window;
    const handleMouseMove = (e: MouseEvent) => {
      const state = dragRef.current;
      const el = ref.current;
      if (!state.active || !el) return;

      const dx = e.clientX - state.startX;
      if (!state.hasMoved && Math.abs(dx) > 4) {
        state.hasMoved = true;
        state.suppressClick = true;
        setIsDragging(true);
      }

      if (state.hasMoved) {
        move(-dx);
        state.startX = e.clientX;
      }
    };

    const stopDragging = () => {
      const state = dragRef.current;
      if (!state.active) return;
      state.active = false;
      setIsDragging(false);
      if (state.suppressClick) {
        ownerWindow.setTimeout(() => {
          dragRef.current.suppressClick = false;
        }, 0);
      }
    };

    ownerWindow.addEventListener('mousemove', handleMouseMove);
    ownerWindow.addEventListener('mouseup', stopDragging);
    ownerWindow.addEventListener('blur', stopDragging);

    return () => {
      ownerWindow.removeEventListener('mousemove', handleMouseMove);
      ownerWindow.removeEventListener('mouseup', stopDragging);
      ownerWindow.removeEventListener('blur', stopDragging);
    };
  }, [ref, move, ownerKey]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 || !ref.current) return;
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startScrollLeft: ref.current.scrollLeft,
        hasMoved: false,
        suppressClick: false
      };
    },
    [ref]
  );

  const onClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.suppressClick) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.suppressClick = false;
    }
  }, []);

  const onDragStart = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  return {
    isDragging,
    dragHandlers: {
      onMouseDown,
      onClickCapture,
      onDragStart
    }
  };
}

