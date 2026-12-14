import React from 'react';
import {
  Box,
  Compass,
  Cpu,
  Database,
  Globe,
  Layers,
  Shield,
  Terminal,
} from 'lucide-react';
import type { ProjectIcon } from '../types';

interface ProjectIconGlyphProps {
  icon: ProjectIcon;
  className?: string;
}

export const ProjectIconGlyph: React.FC<ProjectIconGlyphProps> = ({
  icon,
  className = 'w-4 h-4',
}) => {
  switch (icon) {
    case 'terminal':
      return <Terminal className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'box':
      return <Box className={className} />;
    case 'layers':
    default:
      return <Layers className={className} />;
  }
};
