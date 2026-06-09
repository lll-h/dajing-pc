# AI质检猿接口清单

来源：`qip-openapi-merged(6).json`
OpenAPI：3.0.1
标题：质检平台 API 文档（合并）
说明：由 user/admin/base/trade 四个服务合并生成
服务地址：https://qip.hauchet.cn
接口总数：334

## 服务汇总

| 服务 | 接口数 |
| --- | ---: |
| user | 88 |
| admin | 45 |
| base | 94 |
| trade | 68 |
| community | 39 |

## user 服务

### 积分体系

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/user/points/admin/adjust` | 运营方手动调整积分（奖励/扣除） | `adminAdjust` |  |
| GET | `/api/user/points/my` | 我的总积分 | `myPoints` |  |
| GET | `/api/user/points/my/history` | 我的积分流水（分页） | `myHistory` |  |
| GET | `/api/user/points/rules` | 积分规则说明（公开） | `rules` |  |
| GET | `/api/user/points/user/{userId}` | 查询指定用户积分（运营方） | `userPoints` |  |

### 寄样地址

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/user/shipping-address` | 我的地址列表（按默认优先排序） | `myAddresses` |  |
| POST | `/api/user/shipping-address` | 新增地址 | `create` |  |
| DELETE | `/api/user/shipping-address/{id}` | 删除地址（软删除） | `delete` |  |
| GET | `/api/user/shipping-address/{id}` | 地址详情 | `detail` |  |
| PUT | `/api/user/shipping-address/{id}` | 修改地址 | `update` |  |
| PUT | `/api/user/shipping-address/{id}/default` | 设为默认地址 | `setDefault` |  |
| GET | `/api/user/shipping-address/default` | 获取我的默认地址（无则返回 null） | `myDefault` |  |

### 角色权限管理

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/user/role` | 新增自定义角色 | `create_1` |  |
| DELETE | `/api/user/role/{id}` | 删除自定义角色（内置角色不可删） | `delete_1` |  |
| PUT | `/api/user/role/{id}` | 修改角色名称/描述/状态 | `update_1` |  |
| GET | `/api/user/role/list` | 角色列表 | `list` |  |
| GET | `/api/user/role/user/{userId}` | 查询用户已分配的角色 | `getUserRoles` |  |
| PUT | `/api/user/role/user/{userId}` | 给用户分配角色（全量覆盖） | `assignRoles` |  |
| POST | `/api/user/role/user/{userId}/add` | 追加单个角色给用户 | `addRole` |  |
| DELETE | `/api/user/role/user/{userId}/remove` | 撤销用户某个角色 | `removeRole` |  |

### 开票资料

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/user/invoice-info` | 我的开票资料列表（默认优先） | `myInvoices` |  |
| POST | `/api/user/invoice-info` | 新增开票资料 | `create_2` |  |
| DELETE | `/api/user/invoice-info/{id}` | 删除开票资料（软删除） | `delete_2` |  |
| GET | `/api/user/invoice-info/{id}` | 开票资料详情 | `detail_1` |  |
| PUT | `/api/user/invoice-info/{id}` | 修改开票资料 | `update_2` |  |
| PUT | `/api/user/invoice-info/{id}/default` | 设为默认开票资料 | `setDefault_1` |  |
| GET | `/api/user/invoice-info/default` | 获取我的默认开票资料（无则返回 null） | `myDefault_1` |  |

### 企业

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/user/enterprise/{enterpriseId}` | 根据ID查询企业信息（公开） | `getEnterpriseById` |  |
| PUT | `/api/user/enterprise/{enterpriseId}` | 更新企业信息 | `updateEnterprise` |  |
| PUT | `/api/user/enterprise/{enterpriseId}/audit` | 审核企业入驻（运营方） | `auditEnterprise` |  |
| GET | `/api/user/enterprise/{enterpriseId}/cert` | 查询企业证书列表 | `listCerts` |  |
| POST | `/api/user/enterprise/{enterpriseId}/cert` | 上传企业证书（CMA/CNAS等） | `addCert` |  |
| DELETE | `/api/user/enterprise/{enterpriseId}/cert/{certId}` | 删除企业证书 | `deleteCert` |  |
| PUT | `/api/user/enterprise/{enterpriseId}/disable` | 禁用企业（运营方） | `disableEnterprise` |  |
| PUT | `/api/user/enterprise/{enterpriseId}/enable` | 启用企业（运营方） | `enableEnterprise` |  |
| GET | `/api/user/enterprise/{enterpriseId}/institution-user-id` | 内部接口：查询机构负责人用户ID（trade-service调用） | `getInstitutionUserId` |  |
| PUT | `/api/user/enterprise/{enterpriseId}/upgrade-provider` | 需求方升级为服务提供方（提交服务资质） | `upgradeToProvider` |  |
| GET | `/api/user/enterprise/all` | 所有企业列表（运营方，支持按状态/关键字筛选） | `allList` |  |
| GET | `/api/user/enterprise/list` | 分页查询已认证机构列表（公开） | `pageInstitutions` |  |
| GET | `/api/user/enterprise/my` | 获取我的企业信息 | `getMyEnterprise` |  |
| POST | `/api/user/enterprise/ocr/business-license` | 营业执照OCR识别 | `ocrBusinessLicense` |  |
| GET | `/api/user/enterprise/pending` | 待审核企业列表（运营方） | `pendingList` |  |
| POST | `/api/user/enterprise/register` | 提交企业入驻申请（支持未登录：通过 contactPhone 自动找/建账号） | `registerEnterprise` |  |

### 企业工作台

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/user/enterprise/workbench/customer-trend` | 工作台-用户趋势（咨询/活跃/新增） | `customerTrend` |  |
| GET | `/api/user/enterprise/workbench/delivery-trend` | 工作台-业务执行与交付趋势 | `deliveryTrend` |  |
| GET | `/api/user/enterprise/workbench/income-structure` | 工作台-收入结构（环形图） | `incomeStructure` |  |
| GET | `/api/user/enterprise/workbench/order-trend` | 工作台-接单与转化趋势 | `orderTrend` |  |
| GET | `/api/user/enterprise/workbench/service-distribution` | 工作台-服务与商品总览（按 serviceType 的订单分布，饼图） | `serviceDistribution` |  |
| GET | `/api/user/enterprise/workbench/service-overview` | 工作台-业务承接总览（累计订单/进行中/已完成/待响应需求） | `serviceOverview` |  |
| GET | `/api/user/enterprise/workbench/summary` | 工作台-顶部 5 卡摘要 | `summary` |  |
| GET | `/api/user/enterprise/workbench/todo` | 工作台-待办事项（9 项） | `todo` |  |

### 认证

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/user/auth/login` | 手机号+验证码登录（未注册自动注册） | `login` |  |
| POST | `/api/user/auth/login/password` | 账号密码登录（支持手机号/邮箱/营业执照号） | `passwordLogin` |  |
| POST | `/api/user/auth/logout` | 退出登录 | `logout` |  |
| POST | `/api/user/auth/refresh` | 刷新令牌（refreshToken 换新 token，旧令牌同时失效） | `refresh` |  |
| POST | `/api/user/auth/register` | 账号密码注册（需先获取短信验证码） | `register` |  |
| POST | `/api/user/auth/reset-password` | 忘记密码（用验证码重置） | `resetPassword` |  |
| POST | `/api/user/auth/sms/send` | 发送短信验证码 | `sendSmsCode` |  |

### 微信认证

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/user/auth/wechat/bind` | 绑定微信账号（已登录用户绑定微信） | `bindWechat` |  |
| POST | `/api/user/auth/wechat/mini/bindPhone` | 微信手机号快捷绑定（getPhoneNumber code） | `wechatBindPhone` |  |
| POST | `/api/user/auth/wechat/mini/login` | 微信小程序快捷登录（wx.login code） | `wechatMiniLogin` |  |
| POST | `/api/user/auth/wechat/qr/login` | 微信扫码登录（PC端 OAuth2 code） | `wechatQrLogin` |  |

### 文件上传

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/user/file/upload` | 通用文件上传 | `upload` |  |
| POST | `/api/user/file/upload/cert` | 上传资质文件（授权委托书、检测资质等） | `uploadCert` |  |
| POST | `/api/user/file/upload/id-card` | 上传身份证照片 | `uploadIdCard` |  |
| POST | `/api/user/file/upload/license` | 上传营业执照 | `uploadLicense` |  |
| POST | `/api/user/file/upload/wx-avatar` | 上传微信头像（公开，登录前使用） | `uploadWxAvatar` |  |

### 用户

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/user/user/{userId}` | 根据ID查询用户信息（内部接口） | `getUserById` |  |
| PUT | `/api/user/user/{userId}/member-level` | 更新会员等级（服务间内部接口，传 X-Internal-Secret） | `updateMemberLevel` |  |
| PUT | `/api/user/user/{userId}/real-name/audit` | 审核实名认证（运营方） | `auditRealName` |  |
| PUT | `/api/user/user/{userId}/status` | 更新用户状态（管理员内部接口） | `updateStatus` |  |
| PUT | `/api/user/user/avatar` | 修改头像 | `updateAvatar` |  |
| GET | `/api/user/user/current` | 获取当前登录用户信息 | `getCurrentUser` |  |
| GET | `/api/user/user/list` | 用户列表（运营方，支持按状态/关键字筛选） | `listUsers` |  |
| GET | `/api/user/user/me` | 获取当前登录用户信息 | `getCurrentUser_1` |  |
| PUT | `/api/user/user/nickname` | 修改昵称 | `updateNickname` |  |
| GET | `/api/user/user/real-name/pending` | 待审核实名认证列表（运营方） | `pendingRealName` |  |

### 用户-统计聚合

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/user/stats/admin/online` | 在线统计（在线用户/机构/专家 —— 基于 sa-token session） | `adminOnline` |  |
| GET | `/api/user/stats/admin/pending-counts` | 平台用户相关审核待办计数（企业认证/实名认证） | `adminPendingCounts` |  |
| GET | `/api/user/stats/admin/summary` | 平台用户数据摘要（今日/昨日 入驻企业、新增用户） | `adminSummary` |  |
| GET | `/api/user/stats/enterprise/{enterpriseId}/customer-trend` | 企业的客户趋势（按日：咨询/活跃/新增客户） | `enterpriseCustomerTrend` |  |

### 账号安全

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| PUT | `/api/user/account/email` | 绑定/更换邮箱（需密码验证） | `changeEmail` |  |
| PUT | `/api/user/account/password` | 设置/修改登录密码 | `changePassword` |  |
| PUT | `/api/user/account/phone` | 更换手机号（需新手机号验证码） | `changePhone` |  |
| PUT | `/api/user/account/profile` | 更新个人资料（昵称、头像） | `updateProfile` |  |
| GET | `/api/user/account/real-name` | 查询我的实名认证状态 | `getRealNameStatus` |  |
| POST | `/api/user/account/real-name` | 提交个人实名认证 | `submitRealName` |  |
| PUT | `/api/user/account/username` | 设置用户名（用于用户名+密码登录） | `setUsername` |  |

## admin 服务

### 管理-报告管理

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/admin/report/{reportId}` | 查看报告详情 | `getReport` |  |
| PUT | `/api/admin/admin/report/{reportId}/invalidate` | 作废/隐藏违规报告 | `invalidate` |  |
| GET | `/api/admin/admin/report/list` | 报告全列表 | `listReports` |  |

### 管理-内容审核

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| DELETE | `/api/admin/admin/content/article/{id}` | 删除违规资讯 | `deleteArticle` |  |
| GET | `/api/admin/admin/content/article/{id}` | 资讯详情 | `getArticle` |  |
| PUT | `/api/admin/admin/content/article/{id}/status` | 审核通过/下架资讯（status:1=发布 0=草稿 2=下架） | `updateArticleStatus` |  |
| GET | `/api/admin/admin/content/articles` | 查看资讯列表（含草稿/待审） | `listArticles` |  |
| DELETE | `/api/admin/admin/content/comment/{id}` | 删除违规评论 | `deleteComment` |  |
| DELETE | `/api/admin/admin/content/question/{id}` | 删除违规问答（软删） | `deleteQuestion` |  |
| GET | `/api/admin/admin/content/question/{id}` | 问答详情 | `getQuestion` |  |
| GET | `/api/admin/admin/content/questions` | 查看问答列表 | `listQuestions` |  |

### 管理-评价管理

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| DELETE | `/api/admin/admin/evaluation/{evaluationId}` | 删除违规评价 | `delete_1` |  |
| GET | `/api/admin/admin/evaluation/list` | 评价全列表 | `list` |  |
| GET | `/api/admin/admin/evaluation/order/{orderId}` | 查看指定订单评价 | `getByOrder` |  |

### 管理-企业审核

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/admin/enterprise/{enterpriseId}` | 企业详情 | `detail` |  |
| PUT | `/api/admin/admin/enterprise/{enterpriseId}/audit` | 审核企业入驻申请 | `audit` |  |
| PUT | `/api/admin/admin/enterprise/{enterpriseId}/disable` | 禁用企业 | `disable_1` |  |
| PUT | `/api/admin/admin/enterprise/{enterpriseId}/enable` | 启用企业 | `enable_1` |  |
| GET | `/api/admin/admin/enterprise/list` | 所有企业列表（支持按状态/关键字筛选） | `allList` |  |
| GET | `/api/admin/admin/enterprise/pending` | 待审核企业列表 | `pendingList` |  |

### 管理-数据统计

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/admin/dashboard/overview` | 平台数据概览（原有） | `overview` |  |
| GET | `/api/admin/admin/dashboard/workbench/business-trend` | 工作台-检测业务趋势（发布/响应/完成） | `businessTrend` |  |
| GET | `/api/admin/admin/dashboard/workbench/category-cloud` | 工作台-热门检测品类词云 | `categoryCloud` |  |
| GET | `/api/admin/admin/dashboard/workbench/online-stats` | 工作台-在线统计（用户/机构/专家） | `onlineStats` |  |
| GET | `/api/admin/admin/dashboard/workbench/pending-audits` | 工作台-审核待办计数（8 项） | `workbenchPendingAudits` |  |
| GET | `/api/admin/admin/dashboard/workbench/service-distribution` | 工作台-质量服务结构分布（环形图） | `serviceDistribution` |  |
| GET | `/api/admin/admin/dashboard/workbench/summary` | 工作台-顶部 5 卡摘要 | `workbenchSummary` |  |
| GET | `/api/admin/admin/dashboard/workbench/trade-trend` | 工作台-服务交易与质量产出趋势 | `tradeTrend` |  |

### 管理-系统设置

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/admin/system/audit-log` | 查看操作日志 | `auditLog` |  |

### 管理-需求/订单监管

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/admin/order/{orderId}` | 查看订单详情 | `getOrder` |  |
| PUT | `/api/admin/admin/order/{orderId}/force-close` | 强制关闭订单（介入纠纷） | `forceClose` |  |
| DELETE | `/api/admin/admin/order/demand/{demandId}` | 删除违规需求（软删） | `deleteDemand` |  |
| GET | `/api/admin/admin/order/demand/{demandId}` | 需求详情 | `getDemand` |  |
| GET | `/api/admin/admin/order/demands` | 查看所有需求列表 | `listDemands` |  |
| GET | `/api/admin/admin/order/list` | 订单全列表 | `listOrders` |  |

### 管理-用户

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/admin/user/{userId}` | 用户详情 | `getUser` |  |
| PUT | `/api/admin/admin/user/{userId}/disable` | 禁用用户 | `disable` |  |
| PUT | `/api/admin/admin/user/{userId}/enable` | 启用用户 | `enable` |  |
| GET | `/api/admin/admin/user/list` | 用户列表（支持按状态/关键字筛选） | `listUsers` |  |

### 字典数据维护

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/admin/dict` | 新增字典项（运营方） | `create` |  |
| DELETE | `/api/admin/dict/{id}` | 删除字典项（运营方） | `delete` |  |
| PUT | `/api/admin/dict/{id}` | 修改字典项（运营方） | `update` |  |
| PUT | `/api/admin/dict/{id}/status` | 启用/禁用字典项（运营方） | `toggleStatus` |  |
| GET | `/api/admin/dict/list/{dictType}` | 按类型查询字典列表（公开） | `listByType` |  |
| GET | `/api/admin/dict/types` | 查询所有字典类型（运营方） | `allTypes` |  |

## base 服务

### 标准订阅

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/base/standard/follow/my` | 我的订阅列表（分页） | `myFollows` |  |
| GET | `/api/base/standard/follow/status/{standardId}` | 查询是否已订阅 | `status` |  |
| POST | `/api/base/standard/follow/toggle/{standardId}` | 订阅/取消订阅标准（切换） | `toggle` |  |

### 服务需求对接

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/base/consultation/{id}` | 需求详情 | `detail_9` |  |
| PUT | `/api/base/consultation/admin/{id}/close` | 运营方：关闭需求 | `close` |  |
| PUT | `/api/base/consultation/admin/{id}/reply` | 运营方：回复需求 | `reply` |  |
| GET | `/api/base/consultation/admin/list` | 运营方：分页查看所有需求 | `adminList_1` |  |
| GET | `/api/base/consultation/my` | 我的需求列表 | `myList` |  |
| POST | `/api/base/consultation/submit` | 提交服务需求（可匿名，登录后自动关联） | `submit_1` |  |

### 机构服务项目

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/base/institution/{institutionId}/service/list` | 机构服务列表（公开，仅上架） | `listByInstitution` |  |
| POST | `/api/base/institution/service` | 新建服务项目（机构方/运营方） | `create_4` |  |
| DELETE | `/api/base/institution/service/{id}` | 删除服务项目（机构方/运营方） | `delete_4` |  |
| GET | `/api/base/institution/service/{id}` | 服务详情（公开） | `detail_6` |  |
| PUT | `/api/base/institution/service/{id}` | 编辑服务项目（机构方/运营方） | `update_4` |  |
| PUT | `/api/base/institution/service/{id}/shelve` | 上架服务（机构方/运营方） | `shelve` |  |
| PUT | `/api/base/institution/service/{id}/unshelve` | 下架服务（机构方/运营方） | `unshelve` |  |
| GET | `/api/base/institution/service/my` | 服务列表（机构方/运营方） | `myServices` |  |

### 计量服务

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/base/measurement/{id}` | 计量机构详情（公开） | `detail_2` |  |
| GET | `/api/base/measurement/list` | 分页查询计量机构（公开） | `list_3` |  |

### 计量器具目录

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/measurement-instrument` | 新增计量器具（运营方） | `create_2` |  |
| DELETE | `/api/base/measurement-instrument/{id}` | 删除计量器具（运营方） | `delete_2` |  |
| GET | `/api/base/measurement-instrument/{id}` | 计量器具详情（公开） | `detail_3` |  |
| PUT | `/api/base/measurement-instrument/{id}` | 修改计量器具（运营方） | `update_2` |  |
| GET | `/api/base/measurement-instrument/list` | 分页查询计量器具（公开） | `list_4` |  |

### 检测机构

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/base/institution/{id}` | 机构详情（公开，未登录用户联系电话隐藏防跳单） | `detail_5` |  |
| PUT | `/api/base/institution/{id}/admin` | 运营方强制更新机构信息 | `adminUpdate` |  |
| PUT | `/api/base/institution/{id}/service` | 机构更新服务范围/简介/联系方式（入驻机构自助修改） | `updateService` |  |
| POST | `/api/base/institution/enroll` | 机构入驻（内部/运营方调用，幂等） | `enroll_1` |  |
| GET | `/api/base/institution/list` | 分页查询检测机构（公开） | `list_6` |  |
| GET | `/api/base/institution/search` | ES全文搜索检测机构（公开） | `search` |  |

### 检测项目库

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/inspection-item` | 新增检测项目（运营方） | `create_5` |  |
| DELETE | `/api/base/inspection-item/{id}` | 删除检测项目（运营方） | `delete_5` |  |
| GET | `/api/base/inspection-item/{id}` | 项目详情（公开） | `detail_7` |  |
| PUT | `/api/base/inspection-item/{id}` | 修改检测项目（运营方） | `update_5` |  |
| GET | `/api/base/inspection-item/by-category` | 按分类列出全部项目（公开，供下单选择） | `byCategory` |  |
| GET | `/api/base/inspection-item/list` | 分页查询检测项目（公开） | `list_7` |  |

### 检测项目申请

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/inspection-item/apply` | 机构提交自定义检测项目申请 | `apply` |  |
| PUT | `/api/base/inspection-item/apply/{id}/audit` | 运营方审核申请（通过自动入库，驳回记录原因） | `audit` |  |
| GET | `/api/base/inspection-item/apply/admin/list` | 运营方查看全部申请 | `adminList` |  |
| GET | `/api/base/inspection-item/apply/my` | 我的申请列表（机构方） | `myApplies` |  |

### 认证认可

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/certification/agency` | 新增认证机构（运营方） | `createAgency_1` |  |
| DELETE | `/api/base/certification/agency/{id}` | 删除认证机构（运营方） | `deleteAgency_1` |  |
| GET | `/api/base/certification/agency/{id}` | 认证机构详情（公开） | `agencyDetail_1` |  |
| PUT | `/api/base/certification/agency/{id}` | 修改认证机构（运营方） | `updateAgency_1` |  |
| GET | `/api/base/certification/agency/list` | 分页查询认证机构（公开） | `agencyList_1` |  |
| POST | `/api/base/certification/guide` | 新增认证流程指南（运营方） | `createGuide` |  |
| DELETE | `/api/base/certification/guide/{id}` | 删除认证流程指南（运营方） | `deleteGuide` |  |
| GET | `/api/base/certification/guide/{id}` | 认证流程指南详情（公开） | `guideDetail` |  |
| PUT | `/api/base/certification/guide/{id}` | 修改认证流程指南（运营方） | `updateGuide` |  |
| GET | `/api/base/certification/guide/list` | 认证流程指南列表（公开） | `guideList` |  |

### 诊断自评工具

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/diagnosis/tool` | 新增自评问卷（运营方） | `create_6` |  |
| GET | `/api/base/diagnosis/tool/{id}` | 问卷详情含题目列表（公开） | `detail_8` |  |
| PUT | `/api/base/diagnosis/tool/{id}` | 修改问卷（运营方） | `update_6` |  |
| PUT | `/api/base/diagnosis/tool/{id}/status` | 上线/下线问卷（运营方） | `toggleStatus` |  |
| POST | `/api/base/diagnosis/tool/{id}/submit` | 提交自评答案，返回诊断评分与建议 | `submit` |  |
| POST | `/api/base/diagnosis/tool/{questionnaireId}/question` | 新增题目（运营方） | `addQuestion` |  |
| GET | `/api/base/diagnosis/tool/list` | 自评问卷列表（公开） | `list_8` |  |
| DELETE | `/api/base/diagnosis/tool/question/{questionId}` | 删除题目（运营方） | `deleteQuestion` |  |
| PUT | `/api/base/diagnosis/tool/question/{questionId}` | 修改题目（运营方） | `updateQuestion` |  |

### 政策法规

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/policy` | 新增政策（运营方） | `create_1` |  |
| DELETE | `/api/base/policy/{id}` | 删除政策（运营方） | `delete_1` |  |
| GET | `/api/base/policy/{id}` | 政策详情（公开） | `detail_1` |  |
| PUT | `/api/base/policy/{id}` | 修改政策（运营方） | `update_1` |  |
| GET | `/api/base/policy/list` | 分页查询政策法规（公开） | `list_1` |  |

### 知识库

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/knowledge` | 发布知识内容 | `create_3` |  |
| DELETE | `/api/base/knowledge/{id}` | 删除知识内容（运营方） | `delete_3` |  |
| GET | `/api/base/knowledge/{id}` | 知识详情（公开） | `detail_4` |  |
| PUT | `/api/base/knowledge/{id}` | 修改知识内容 | `update_3` |  |
| GET | `/api/base/knowledge/list` | 分页查询知识库（公开） | `list_5` |  |

### 质量标准

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/standard` | 新增标准（运营方） | `create` |  |
| DELETE | `/api/base/standard/{id}` | 删除标准（运营方） | `delete` |  |
| GET | `/api/base/standard/{id}` | 标准详情（公开） | `detail` |  |
| PUT | `/api/base/standard/{id}` | 修改标准（运营方） | `update` |  |
| GET | `/api/base/standard/list` | 分页查询标准（公开） | `list` |  |

### 质量培训

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/training/course` | 新增培训课程（运营方） | `createCourse` |  |
| POST | `/api/base/training/course/{courseId}/enroll` | 培训课程报名 | `enroll` |  |
| GET | `/api/base/training/course/{courseId}/enrollments` | 查看课程报名列表（运营方） | `courseEnrollments` |  |
| DELETE | `/api/base/training/course/{id}` | 删除培训课程（运营方） | `deleteCourse` |  |
| GET | `/api/base/training/course/{id}` | 培训课程详情（公开） | `courseDetail` |  |
| PUT | `/api/base/training/course/{id}` | 修改培训课程（运营方） | `updateCourse` |  |
| GET | `/api/base/training/course/list` | 分页查询培训课程（公开） | `courseList` |  |
| PUT | `/api/base/training/enrollment/{id}/cancel` | 取消报名 | `cancelEnrollment` |  |
| GET | `/api/base/training/enrollment/my` | 我的报名列表 | `myEnrollments` |  |

### 质量诊断

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/base/diagnosis/agency` | 新增诊断机构（运营方） | `createAgency` |  |
| DELETE | `/api/base/diagnosis/agency/{id}` | 删除诊断机构（运营方） | `deleteAgency` |  |
| GET | `/api/base/diagnosis/agency/{id}` | 诊断机构详情（公开） | `agencyDetail` |  |
| PUT | `/api/base/diagnosis/agency/{id}` | 修改诊断机构（运营方） | `updateAgency` |  |
| GET | `/api/base/diagnosis/agency/list` | 分页查询诊断机构（公开） | `agencyList` |  |
| POST | `/api/base/diagnosis/case` | 新增诊断案例（运营方） | `createCase` |  |
| DELETE | `/api/base/diagnosis/case/{id}` | 删除诊断案例（运营方） | `deleteCase` |  |
| GET | `/api/base/diagnosis/case/{id}` | 诊断案例详情（公开） | `caseDetail` |  |
| PUT | `/api/base/diagnosis/case/{id}` | 修改诊断案例（运营方） | `updateCase` |  |
| GET | `/api/base/diagnosis/case/list` | 分页查询诊断案例（公开） | `caseList` |  |

### 资讯聚合

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/base/news/list` | 首页资讯聚合（公开） | `list_2` |  |

## trade 服务

### 报价明细

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/trade/bid-fee/{bidId}` | 查询报价费用明细 | `list_1` |  |
| POST | `/api/trade/bid-fee/{bidId}` | 保存/更新报价费用明细（机构提交报价时调用） | `save` |  |

### 订单

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/trade/order/{orderId}` | 订单详情 | `getOrder` |  |
| PUT | `/api/trade/order/{orderId}/amend-entrust` | 修改委托（异常订单，调整检测项目等） | `amendEntrust` |  |
| PUT | `/api/trade/order/{orderId}/cancel` | 取消订单 | `cancelOrder` |  |
| PUT | `/api/trade/order/{orderId}/confirm-offline-payment` | 机构确认线下收款，订单 0→1 | `confirmOfflinePayment` |  |
| PUT | `/api/trade/order/{orderId}/confirm-report` | 确认报告完成 | `confirmReport` |  |
| PUT | `/api/trade/order/{orderId}/offline-payment` | 上传线下支付凭证（待支付订单） | `uploadOfflinePayment` |  |
| PUT | `/api/trade/order/{orderId}/pay-callback` | 支付回调：资金入托管，订单 0→1（待寄样） | `payCallback` |  |
| PUT | `/api/trade/order/{orderId}/release-escrow` | 放款：资金托管→已放款（确认报告后自动调用，运营方也可手动触发） | `releaseEscrow` |  |
| POST | `/api/trade/order/{orderId}/sample-return` | 退样申请（异常订单，需求方申请退回样品） | `sampleReturn` |  |
| POST | `/api/trade/order/{orderId}/sample-supplement` | 补样申请（异常订单，需求方重新寄送样品） | `sampleSupplement` |  |
| GET | `/api/trade/order/admin/list` | 订单全列表（运营方） | `adminListOrders` |  |
| POST | `/api/trade/order/confirm` | 下单确认（推荐） | `confirmOrder` |  |
| POST | `/api/trade/order/confirm/{bidId}` | 确认报价生成订单（旧接口，保留兼容） | `confirmBid` |  |
| POST | `/api/trade/order/evaluate` | 提交服务评价 | `evaluate` |  |
| DELETE | `/api/trade/order/evaluate/{evaluationId}` | 删除违规评价（运营方） | `deleteEvaluation` |  |
| GET | `/api/trade/order/evaluate/{orderId}` | 按订单查评价（运营方） | `getEvaluation` |  |
| GET | `/api/trade/order/evaluate/admin/list` | 评价全列表（运营方） | `adminListEvaluations` |  |
| GET | `/api/trade/order/my` | 我的订单列表 | `myOrders` |  |
| GET | `/api/trade/order/prepare` | 下单预览（根据 SKU 获取机构+服务信息） | `prepare` |  |
| POST | `/api/trade/order/receive-confirm` | 机构确认收样，状态 2→3(检测中)或 8(异常) | `receiveConfirm` |  |
| POST | `/api/trade/order/shipping` | 需求方提交寄样/上门取样信息，状态 1→2 | `submitShipping` |  |
| POST | `/api/trade/order/sku` | SKU 下单（选定机构服务直接下单） | `placeSkuOrder` |  |

### 订单进度

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/trade/order-progress/{orderId}` | 查询订单进度列表 | `list` |  |
| POST | `/api/trade/order-progress/{orderId}/add` | 机构添加进度节点 | `add` |  |

### 发票申请

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| PUT | `/api/trade/invoice/{applyId}/handle` | 处理发票申请（机构/运营方） | `handle` |  |
| POST | `/api/trade/invoice/apply` | 提交发票申请 | `apply_1` |  |
| GET | `/api/trade/invoice/my` | 我的发票申请列表 | `myApplies` |  |

### 检测报告

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/trade/report/{reportId}` | 按报告ID查看报告（运营方） | `getById` |  |
| GET | `/api/trade/report/{reportId}/download` | 下载报告 PDF（鉴权后返回 PreSigned URL，15 分钟有效） | `download` |  |
| POST | `/api/trade/report/{reportId}/generate` | 生成报告 PDF（iText7 → MinIO） | `generate` |  |
| PUT | `/api/trade/report/{reportId}/invalidate` | 作废违规报告（运营方） | `invalidate` |  |
| GET | `/api/trade/report/admin/list` | 报告全列表（运营方） | `adminList` |  |
| GET | `/api/trade/report/order/{orderId}` | 按订单查看报告 | `getByOrder` |  |
| POST | `/api/trade/report/upload` | 机构上传检测报告 | `upload` |  |
| GET | `/api/trade/report/verify/{reportNo}` | 按报告编号查验（公开） | `verify` |  |

### 检测需求

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| DELETE | `/api/trade/demand/{demandId}` | 删除违规需求（运营方，软删） | `deleteDemand` |  |
| GET | `/api/trade/demand/{demandId}` | 需求详情 | `getDemand` |  |
| GET | `/api/trade/demand/{demandId}/bids` | 查看需求报价列表 | `getBids` |  |
| PUT | `/api/trade/demand/{demandId}/close` | 关闭需求 | `closeDemand` |  |
| PUT | `/api/trade/demand/{demandId}/draft` | 修改草稿内容 | `updateDraft` |  |
| PUT | `/api/trade/demand/{demandId}/publish` | 发布草稿（status 0→1） | `publishDraft` |  |
| POST | `/api/trade/demand/bid` | 机构报价 | `submitBid` |  |
| POST | `/api/trade/demand/draft` | 暂存草稿（必填字段可不完整） | `saveDraft` |  |
| GET | `/api/trade/demand/hall` | 需求大厅（公开） | `hall` |  |
| GET | `/api/trade/demand/my` | 我的需求列表 | `myDemands` |  |
| POST | `/api/trade/demand/publish` | 发布检测需求 | `publishDemand` |  |

### 交易-统计聚合

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/trade/stats/admin/business-trend` | 检测业务趋势（按日聚合：发布需求/响应需求/完成检测） | `adminBusinessTrend` |  |
| GET | `/api/trade/stats/admin/category-cloud` | 热门检测品类词云（TOP-K 品类） | `adminCategoryCloud` |  |
| GET | `/api/trade/stats/admin/pending-counts` | 平台交易相关待审核/异常计数 | `adminPendingCounts` |  |
| GET | `/api/trade/stats/admin/service-distribution` | 质量服务结构分布（需求按 serviceType 聚合） | `adminServiceDistribution` |  |
| GET | `/api/trade/stats/admin/summary` | 平台交易数据摘要（今日/昨日） | `adminSummary` |  |
| GET | `/api/trade/stats/admin/trade-trend` | 服务交易与质量产出趋势（按日聚合：成交/已完成/平台收入） | `adminTradeTrend` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/business-overview` | 企业-业务承接总览（累计订单/进行中/已完成/待响应需求） | `enterpriseBusinessOverview` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/delivery-trend` | 企业-执行与交付趋势（按日：进行中/完成/报告上传） | `enterpriseDeliveryTrend` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/income` | 企业收入结构（已回款/待回款/退款） | `enterpriseIncome` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/order-trend` | 企业接单与转化趋势（按日聚合：接收/报价/成交） | `enterpriseOrderTrend` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/service-distribution` | 企业-服务与商品总览（按 serviceType 的订单分布） | `enterpriseServiceDistribution` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/summary` | 企业工作台摘要（今日订单/待办需求/完成报告/今日收入） | `enterpriseSummary` |  |
| GET | `/api/trade/stats/enterprise/{enterpriseId}/todo` | 企业待办事项计数 | `enterpriseTodo` |  |

### 退款申请

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| PUT | `/api/trade/refund/{id}/audit` | 运营方审核退款申请（通过=通知机构，驳回=3） | `audit` |  |
| PUT | `/api/trade/refund/{id}/institution-confirm` | 机构确认线下退款完成（status 1→2） | `institutionConfirm` |  |
| GET | `/api/trade/refund/admin/list` | 运营方：分页查看所有退款申请 | `adminList_1` |  |
| POST | `/api/trade/refund/apply` | 提交退款申请 | `apply` |  |
| GET | `/api/trade/refund/my` | 我的退款申请列表 | `myList` |  |

### 直接下单

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/trade/order/direct` | 直接下单（计量/认证/标准编写） | `placeDirectOrder` |  |

### 自动报价

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/trade/bid/auto-quote/calculate` | 根据选择的检测项目自动计算报价明细 | `calculate` |  |

## community 服务

### 点赞

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/community/like/count` | 查询点赞数量（公开） | `count` |  |
| GET | `/api/community/like/status` | 查询是否已点赞 | `status` |  |
| POST | `/api/community/like/toggle` | 切换点赞（已赞则取消，未赞则点赞） | `toggle` |  |

### 关注问题

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/community/follow/my` | 我关注的问题ID列表 | `myFollows` |  |
| GET | `/api/community/follow/question/status` | 是否已关注问题 | `status_1` |  |
| POST | `/api/community/follow/question/toggle` | 关注/取消关注问题 | `toggle_1` |  |

### 评论

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/community/comment` | 发表评论 | `create_1` |  |
| DELETE | `/api/community/comment/{id}` | 删除评论（本人或运营方） | `delete` |  |
| DELETE | `/api/community/comment/admin/{id}` | 删除违规评论（运营方） | `adminDelete_1` |  |
| GET | `/api/community/comment/list` | 查看评论列表（公开） | `list_2` |  |

### 社区-统计聚合

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/community/stats/admin/pending-counts` | 内容审核相关待办（文章/评论/未回答问题） | `adminPendingCounts` |  |
| GET | `/api/community/stats/enterprise/{enterpriseId}/consultation-pending` | 企业端咨询待回复计数（归属专家 = 本企业用户的未回答问题） | `enterpriseConsultationPending` |  |

### 社区问答

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/community/question` | 发布问题 | `post` |  |
| DELETE | `/api/community/question/{id}` | 删除违规问答（运营方，软删） | `adminDelete` |  |
| GET | `/api/community/question/{id}` | 问题详情（公开） | `detail` |  |
| POST | `/api/community/question/{id}/answer` | 回答问题 | `answer` |  |
| GET | `/api/community/question/{id}/answers` | 获取问题的所有回答（公开） | `answers` |  |
| PUT | `/api/community/question/{questionId}/accept/{answerId}` | 采纳回答 | `accept` |  |
| GET | `/api/community/question/list` | 分页查询问答（公开） | `list` |  |
| GET | `/api/community/question/my` | 我的提问列表（需登录） | `myQuestions` |  |

### 我的收藏

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| GET | `/api/community/favorite/my` | 我的收藏列表（分页） | `myFavorites` |  |
| GET | `/api/community/favorite/status` | 查询是否已收藏 | `status_2` |  |
| POST | `/api/community/favorite/toggle` | 切换收藏（已收藏则取消，未收藏则添加） | `toggle_2` |  |

### 行业专家

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/community/expert` | 新增专家（运营方） | `create` |  |
| GET | `/api/community/expert/{id}` | 专家详情（公开） | `detail_1` |  |
| GET | `/api/community/expert/list` | 分页查询专家（公开） | `list_1` |  |

### 行业资讯

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/community/article` | 发布资讯 | `create_2` |  |
| DELETE | `/api/community/article/{id}` | 删除资讯（运营方） | `delete_1` |  |
| GET | `/api/community/article/{id}` | 资讯详情（公开） | `detail_2` |  |
| PUT | `/api/community/article/{id}` | 修改资讯 | `update` |  |
| PUT | `/api/community/article/{id}/status` | 审核/下架资讯（运营方，status: 0=草稿 1=已发布 2=已下架） | `updateStatus` |  |
| GET | `/api/community/article/by-standard/{standardId}` | 查询标准解读文章（公开，按 standardId） | `interpretations` |  |
| GET | `/api/community/article/list` | 分页查询资讯（公开） | `list_3` |  |
| GET | `/api/community/article/my` | 我发布的资讯（需登录） | `myArticles` |  |

### 专家预约

| Method | Path | Summary | OperationId | Deprecated |
| --- | --- | --- | --- | --- |
| POST | `/api/community/expert-appointment` | 提交预约咨询意向 | `submit` |  |
| PUT | `/api/community/expert-appointment/{id}/cancel` | 取消预约 | `cancel` |  |
| PUT | `/api/community/expert-appointment/{id}/confirm` | 运营方：确认预约 | `confirm` |  |
| GET | `/api/community/expert-appointment/admin/list` | 运营方：查看所有预约 | `adminList` |  |
| GET | `/api/community/expert-appointment/my` | 我的预约列表 | `myList` |  |
