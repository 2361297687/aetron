# 射手村

HTML + Three.js 单人村庄漫游 Demo。模型、地表纹理和音效在本地生成，不需要 API 密钥或素材服务器。

- 直接用支持 WebGL 2 的现代浏览器打开 `射手村.html`，建议启用硬件加速。
- 点击或轻触地面移动，移动中可以重新选点。点击不可达区域时，角色前往最近的可达位置。
- 默认行走。点击右下角的「奔跑」切换跑步，按钮亮起时速度约为行走的两倍。再点一次恢复行走。也可按住 Shift 临时奔跑。两种方式都支持在移动中切换。
- 右上角的地图可以选点，紫点表示当前位置。点击房屋图标可前往门口。地图上方是世界坐标的 -Z 方向，游戏相机从 +X、+Z 方向俯视。
- 音乐默认关闭。按 Esc 可以关闭地图，支持全屏的浏览器提供全屏按钮。

## 村庄布局

射手村的移动范围是 72 × 52 个场景单位，面积为原来 39 × 32 的三倍。角色可以沿三座木桥跨过村内的河流。道路和草地延伸到可行走范围之外，点击界外时角色会停在边界内最近的可达位置。

出生点附近有带草檐和藤花的绿顶小屋、屋顶装着双喇叭的广播站。西侧是橙顶花塔，过桥往东可以找到带交叉木梁的花舍。

## 开发

Node.js 22.12+，运行 `npm ci` 和 `npm run dev`。运行 `npm run build` 可在 dist 目录生成网站和独立的射手村.html。独立版包含 Three.js，保留其 MIT 许可。运行 `node --test` 可检查地图面积、移动边界与过桥路线。

村庄采用正交投影，俯角 30°、方位角 45°。主路沿 X/Z 轴铺设，因此屏幕上的道路与水平线夹角约为 26.6°。屏幕高度固定对应 17 个场景单位。画面居中跟随角色，没有缓动。

### 源码目录

人物模型和动作放在 `character/`，地图模型和寻路放在 `map/`。两者共用根目录的 `art.js`。

| 源码 | 内容 |
| --- | --- |
| [character/player-model.js](character/player-model.js) | 角色三维造型、面部绘制与分关节模型 |
| [character/player.js](character/player.js) | 待机呼吸、眨眼和按移动距离驱动的行走、奔跑与动作过渡 |
| [map/layout.js](map/layout.js) | 移动边界、道路、河岸和桥位 |
| [map/village.js](map/village.js) | 建筑布局、牧场、农田、树木与碰撞范围 |
| [map/buildings.js](map/buildings.js) | 四座地标建筑、普通民居和风车房的建模 |
| [map/garden.js](map/garden.js) | 花草、蘑菇与屋顶配色 |
| [map/terrain.js](map/terrain.js) | 地表、水面和桥梁 |
| [map/navigation.js](map/navigation.js) | A* 网格寻路、对角防穿越和路径简化 |
| [art.js](art.js) | 几何体、笔触、轮廓与静态网格合批 |
| [main.js](main.js)、[ui.js](ui.js) | 相机、鼠标触控、场景更新、小地图与音乐 |

## GitHub Pages

[在线体验射手村](https://2361297687.github.io/aetron/)

主分支 `main` 保存源码。GitHub Pages 从 `gh-pages` 分支根目录发布。更新时运行 `npm run build`，将 `dist/射手村.html` 作为发布分支的 `index.html`，保留 `.nojekyll`。单文件版本已内嵌脚本，不依赖网站根目录的资源路径。
