# NammaSpace — 3D Indoor Reconstruction & Viewer

NammaSpace is a web-based platform for reconstructing an indoor space from video and viewing the resulting textured 3D model in a browser.

## Round 2 Proof of Concept

**Live viewer:** https://namma-space-flax.vercel.app/

The deployed viewer loads the reconstructed indoor room model (`namma_room.glb`) with its associated texture.

## 🎥 Project Demo Video

Watch our project demonstration here:

[**▶ Watch the Demo Video on Google Drive**](https://drive.google.com/file/d/1Z5w3bXfDfF-Yxu82BtpDGwlyB7B-WKSz/view?usp=drive_link)

1. Reconstruction Pipeline

NammaSpace follows a video-to-3D reconstruction workflow that transforms real-world indoor video captures into interactive 3D representations.

Pipeline Overview

Real-World Video Capture
          |
          v
   Frame Extraction
          |
          v
 Camera Pose Estimation
     (PyCOLMAP)
          |
          v
  Sparse Reconstruction
          |
          v
   Dense Reconstruction
      (OpenMVS)
          |
          v
  Point Cloud Generation
          |
          v
  Mesh Processing and Export
          |
          v
     GLB Conversion
          |
          v
 Three.js Web Visualization
          |
          v
 Interactive Exploration
 and Prototype Navigation

Pipeline Stages

1. Video Capture

- Captured an indoor hostel-room environment using an iPhone 18.
- Recorded the original video at 4K resolution and 60 FPS.
- Capture date: 22 November 2026.
- The original video was approximately 184.4 seconds long.

2. Frame Extraction

- Extracted individual frames from the recorded video.
- Obtained 122 frames for the reconstruction process.
- Prepared the extracted images for camera estimation and 3D reconstruction.

3. Sparse Reconstruction

- Used PyCOLMAP 4.2.1 for Structure-from-Motion (SfM) processing.
- Estimated camera poses and positions from the extracted images.
- Generated a sparse 3D point cloud.
- Successfully registered 69 images in the reconstruction.

4. Dense Reconstruction

- Used OpenMVS 2.4.0 for dense reconstruction.
- Generated a denser representation of the captured environment.
- Produced approximately 368,786 dense points.

5. Mesh Processing and Export

- Processed the reconstructed geometry to generate a 3D mesh.
- Exported the reconstruction outputs into GLB format.
- Prepared the resulting assets for integration into the web application.

6. Web Integration

- Integrated the exported 3D assets into the Three.js-based viewer.
- Enabled interactive inspection of the reconstructed environment.
- Connected the 3D viewer with Point of Interest (POI) management and prototype pathfinding functionality.

---

2. Reconstruction Results

The Round 2 reconstruction pipeline successfully generated sparse and dense 3D representations from our original indoor video capture.

Capture and Reconstruction Statistics

Parameter| Result
Capture Device| iPhone 18
Capture Environment| Hostel Room
Capture Date| 22 November 2026
Video Resolution| 4K (2160 × 3840)
Recording Frame Rate| 60 FPS
Video Duration| Approximately 184.4 seconds
Extracted Frames| 122
Registered Images| 69
Dense Point Cloud| Approximately 368,786 points
Mesh Vertices| 235,451
Mesh Faces| 470,692
Reconstruction Tool| PyCOLMAP 4.2.1 and OpenMVS 2.4.0

Generated 3D Assets

Asset| Description
"round2_room.glb"| Polygon-based 3D mesh representation of the reconstructed environment
"round2_dense_cloud.glb"| Dense point-cloud representation of the reconstructed environment
"namma_room.glb"| Round 1 reconstruction model

Reconstruction Observations

- The dense point cloud provides a recognizable representation of portions of the captured indoor environment, including the wardrobe, bed, handles, and adjacent wall.
- The mesh provides a connected surface representation of the reconstructed geometry.
- Both mesh and point-cloud outputs are integrated into the web viewer.
- The reconstruction demonstrates the feasibility of converting real-world indoor video captures into browser-viewable 3D assets.

Current Limitations

- The current reconstruction covers only a portion of the captured room rather than the complete indoor environment.
- Some reconstructed geometry is fragmented, incomplete, or noisy.
- Limited image registration affects reconstruction coverage.
- Navigation accuracy depends on the quality and completeness of the reconstructed geometry.

These limitations provide opportunities for future improvements in capture coverage, camera registration, geometry processing, and navigation reliability.

---

3. Technology Stack

NammaSpace combines 3D reconstruction tools, web technologies, and pathfinding algorithms to provide an interactive indoor spatial visualization platform.

Frontend Technologies

Technology| Version| Purpose
HTML5| —| Web application structure
CSS3| —| User interface styling and layout
JavaScript| —| Application logic and interactivity
Three.js| 0.186.1| 3D rendering and interactive scene visualization
Vite| 8.3.5| Frontend development server and production build
Node.js| 24.20.0| JavaScript runtime and build environment

3D Reconstruction Technologies

Technology| Version| Purpose
Python| 3.12 environment| Reconstruction workflow and Python tooling
PyCOLMAP| 4.2.1| Camera pose estimation and sparse reconstruction
OpenMVS| 2.4.0| Dense reconstruction and mesh processing

Algorithms and Application Features

Component| Technology / Approach| Purpose
Sparse Reconstruction| Structure-from-Motion (SfM)| Camera estimation and sparse point generation
Dense Reconstruction| Multi-View Stereo (MVS)| Dense 3D reconstruction
Pathfinding| A* (A-Star)| Grid-based route calculation
Navigation Grid| 44 × 44 grid| Environment representation for pathfinding
Obstacle Detection| 3D geometry sampling| Identification of potential obstacles
POI Management| JavaScript and Browser Local Storage| Adding, searching, and deleting points of interest
3D Asset Format| GLB| Storage and integration of 3D models

Deployment and Development

Technology| Purpose
Git| Version control
GitHub| Source-code hosting and collaboration
Vercel| Web application deployment and hosting


