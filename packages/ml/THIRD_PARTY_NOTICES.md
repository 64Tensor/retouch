# Third-party notices

`@64tensor/retouch-ml` is MIT-licensed (see [LICENSE](LICENSE)). That license covers this package's
code. It doesn't cover the models below: the package contains none of them, and each keeps its own
license.

By default, a user's browser downloads a model the first time a tool needs it, from the address
pinned in this package. If you host the weights yourself, you are the one distributing them, so
keep these notices with your copies. A model you choose through `modelUrl` is yours to check.

[`third-party-models.json`](third-party-models.json) holds the same facts for tools, with every
file's URL, size and SHA-256. Import it as `@64tensor/retouch-ml/third-party-models.json`.

**Last checked: 2026-11-07; YuNet and D-FINE-N 2026-12-04; Sparrow 2026-12-25.** This records what was read at source on that date. It isn't legal
advice, and it comes with no warranty.

Each file is a third party's ONNX conversion or mirror rather than the model author's own, with
two exceptions. 64Tensor exported D-FINE-N from the authors' weights itself, because the public
conversion was broken. Sparrow is the authors' own ONNX file with one change by 64Tensor:
`ceil_mode` is off in its two AveragePool nodes, so it runs on WebGPU. 64Tensor has not changed any
of the other files.

## Models

| Model | Tool | License | Author | Pinned source |
|---|---|---|---|---|
| MODNet | Cutout | Apache-2.0 | [ZHKKKe/MODNet](https://github.com/ZHKKKe/MODNet) | [Xenova/modnet](https://huggingface.co/Xenova/modnet) at `fa2fa54` |
| Real-ESRGAN x4plus | Upscale | BSD-3-Clause | [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | [fernandotonon/QtMeshEditor-realesrgan-onnx](https://huggingface.co/fernandotonon/QtMeshEditor-realesrgan-onnx) at `766bac4` |
| LaMa | Erase | Apache-2.0 | [advimman/lama](https://github.com/advimman/lama) | [Carve/LaMa-ONNX](https://huggingface.co/Carve/LaMa-ONNX) at `c3c0c9e` |
| YuNet | Detect (faces) | MIT | [ShiqiYu/libfacedetection.train](https://github.com/ShiqiYu/libfacedetection.train) | [opencv/opencv_zoo](https://github.com/opencv/opencv_zoo) at `26cc381` |
| D-FINE-N | Detect (objects), Track | Apache-2.0 | [Peterande/D-FINE](https://github.com/Peterande/D-FINE) | [64Tensor/dfine-n-coco-onnx](https://huggingface.co/64Tensor/dfine-n-coco-onnx) at `fd1bebd` |
| Sparrow | Detect (shapes) | Apache-2.0 | [Solenvo/sparrow](https://github.com/Solenvo/sparrow) | [64Tensor/sparrow-coco-onnx](https://huggingface.co/64Tensor/sparrow-coco-onnx) at `4c001eb` |
| SlimSAM-77 | Select | Apache-2.0 | [czg1225/SlimSAM](https://github.com/czg1225/SlimSAM) | [Xenova/slimsam-77-uniform](https://huggingface.co/Xenova/slimsam-77-uniform) at `5850ab4` |
| Depth Anything V2 Small | Depth | Apache-2.0 | [DepthAnything/Depth-Anything-V2](https://github.com/DepthAnything/Depth-Anything-V2) | [onnx-community/depth-anything-v2-small](https://huggingface.co/onnx-community/depth-anything-v2-small) at `4472b73` |
| SCUNet real-PSNR | Denoise | Apache-2.0 or MIT | [cszn/SCUNet](https://github.com/cszn/SCUNet) | [Heliosoph/scunet-onnx](https://huggingface.co/Heliosoph/scunet-onnx) at `6d11417` |
| PP-OCRv4 detector | Read text | Apache-2.0 | [PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) | [SWHL/RapidOCR](https://huggingface.co/SWHL/RapidOCR) at `1cfba2e` |
| PP-OCRv5 Latin recognizer | Read text | Apache-2.0 | [PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) | [monkt/paddleocr-onnx](https://huggingface.co/monkt/paddleocr-onnx) at `7b02d0a` |

## Open points

- **Real-ESRGAN x4plus:** The weights license is inferred from the author's repo license, not stated by the author.
- **LaMa:** The weights license is inferred from the author's repo license, not stated by the author. The conversion's card describes a modified FourierUnit from a fork, and it is a third party's work, not 64Tensor's.
- **YuNet:** The dataset's non-commercial, no-derivatives terms are the strictest in this list, and this is a face model. The training repo is BSD-3-Clause; the MIT file in OpenCV Zoo is the license this copy carries.
- **SCUNet real-PSNR:** The author hasn't said which of the two licenses covers these weights, so both notices are reproduced.

## Training data

A training dataset's terms are separate from a model's license, and the licenses in this file don't
clear them. Whether a dataset's terms reach weights trained on it is an unsettled legal question.
This table says what is known, so you can decide for your own use.

| Model | Dataset | Terms |
|---|---|---|
| MODNet | Flickr portraits, OpenImages, SPS | Not read. |
| Real-ESRGAN x4plus | DIV2K (part of DF2K) | The dataset's site says it is for academic research only, and that image copyright stays with the owners. ([source](https://data.vision.ee.ethz.ch/cvl/DIV2K/)) |
| Real-ESRGAN x4plus | Flickr2K (part of DF2K), OST | Not read. |
| LaMa | Places2 | The terms of use limit the images to non-commercial research and education, and bar distributing them. ([source](http://places2.csail.mit.edu/download-private.html)) |
| YuNet | WIDER FACE | The dataset's site lists a Creative Commons BY-NC-ND license. ([source](http://shuoyang1213.me/WIDERFACE/)) |
| D-FINE-N | COCO | Not read. |
| Sparrow | COCO | Not read. |
| SlimSAM-77 | SA-1B | Meta describes a research-only license on the dataset's page. The full text was not read. ([source](https://ai.meta.com/datasets/segment-anything/)) |
| Depth Anything V2 Small | Virtual KITTI 2 | Listed as CC BY-NC-SA 3.0. ([source](https://europe.naverlabs.com/proxy-virtual-worlds-vkitti-2/)) |
| Depth Anything V2 Small | ImageNet-21K, Places365, SA-1B and others named in the paper | Not read in full for this model. |
| SCUNet real-PSNR | WED, DIV2K, Flickr2K (named in the paper; the exact real-PSNR set is unconfirmed) | DIV2K's site says it is for academic research only. The others were not read. ([source](https://data.vision.ee.ethz.ch/cvl/DIV2K/)) |
| PP-OCRv4 detector | Not identified | Not read. |
| PP-OCRv5 Latin recognizer | Not identified | Not read. |

## Notices and license texts

### MIT: YuNet

```text
MIT License

Copyright (c) 2020 Shiqi Yu <shiqi.yu@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### MIT: SCUNet

SCUNet's weights are published through the author's MIT-licensed KAIR repo, and the pinned
conversion carries the first text below. The second is KAIR's own. The author's SCUNet repo is
Apache-2.0, so SCUNet is listed under Apache-2.0 as well.

```text
MIT License

Copyright (c) 2020 Kai Zhang (cskaizhang@gmail.com)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

```text
MIT License

Copyright (c) 2019 Kai Zhang

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### BSD-3-Clause: Real-ESRGAN

```text
BSD 3-Clause License

Copyright (c) 2021, Xintao Wang
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### Apache-2.0

These models are distributed under the Apache License, Version 2.0, which follows. Of the authors'
repos, only Sparrow's has a NOTICE file; the part that covers the weights is below the list.

- **MODNet** ([ZHKKKe/MODNet](https://github.com/ZHKKKe/MODNet)): The author's license file names no copyright holder.
- **LaMa** ([advimman/lama](https://github.com/advimman/lama)): Copyright [2021] Samsung Research
- **D-FINE-N** ([Peterande/D-FINE](https://github.com/Peterande/D-FINE)): Copyright (c) 2024 The D-FINE Authors. All Rights Reserved. (from its source headers; the license file names no copyright holder)
- **Sparrow** ([Solenvo/sparrow](https://github.com/Solenvo/sparrow)): Copyright 2026 Sparrow Contributors
- **SlimSAM-77** ([czg1225/SlimSAM](https://github.com/czg1225/SlimSAM)): The author's license file names no copyright holder.
- **Depth Anything V2 Small** ([DepthAnything/Depth-Anything-V2](https://github.com/DepthAnything/Depth-Anything-V2)): The author's license file names no copyright holder.
- **SCUNet real-PSNR** ([cszn/SCUNet](https://github.com/cszn/SCUNet)): Copyright 2022 Kai Zhang (cskaizhang@gmail.com, https://cszn.github.io/). All rights reserved.
- **PP-OCRv4 detector** ([PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)): Copyright (c) 2016 PaddlePaddle Authors. All Rights Reserved.
- **PP-OCRv5 Latin recognizer** ([PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)): Copyright (c) 2016 PaddlePaddle Authors. All Rights Reserved.

From Sparrow's NOTICE file:

```text
Sparrow Vision Platform
Copyright 2026 Sparrow Contributors

This product includes software developed as first-party original work for the
Sparrow project and distributed under the Apache License, Version 2.0 (see LICENSE).

No dataset images are distributed in this repository. Official COCO-80 pretrained
checkpoints (`sparrow.pt`, `sparrow-scratch.pt`, `sparrow-l.pt`) were trained and
evaluated on the Microsoft COCO 2017 dataset:
  - COCO 2017 Annotations: Copyright COCO Consortium, licensed under the
    Creative Commons Attribution 4.0 International License (CC BY 4.0)
    (https://cocodataset.org/#termsofuse).
  - Underlying COCO 2017 photographs remain subject to their individual Flickr
    image licenses and COCO Terms of Use; zero COCO images are bundled here.
```

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```
