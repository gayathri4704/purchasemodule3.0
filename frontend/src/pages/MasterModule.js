import React, { useState } from 'react';
import { useERP } from '../context/ERPContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';

const MODULE_CONFIGS = [
  {
    key: 'procurement',
    label: 'Procurement',
    permissions: ['view_dashboard', 'view_pr', 'create_pr', 'edit_pr', 'approve_pr', 'view_purchase_orders', 'create_po', 'edit_po', 'send_po', 'view_products'],
    submodules: [
      { key: 'dashboard', label: 'Dashboard', viewPermissions: ['view_dashboard'], editPermissions: [] },
      { key: 'purchase-request', label: 'Purchase Request', viewPermissions: ['view_pr'], editPermissions: ['create_pr', 'edit_pr', 'approve_pr'] },
      { key: 'purchase-order', label: 'Purchase Order', viewPermissions: ['view_purchase_orders'], editPermissions: ['create_po', 'edit_po', 'send_po'] },
      { key: 'products', label: 'Products', viewPermissions: ['view_products'], editPermissions: [] },
    ]
  },
  {
    key: 'tracker',
    label: 'Purchase Tracker',
    permissions: ['view_po', 'create_grn', 'edit_grn', 'create_invoice', 'edit_invoice', 'create_payment', 'edit_payment'],
    submodules: [
      { key: 'purchase-tracker', label: 'Purchase Tracker', viewPermissions: ['view_po'], editPermissions: ['create_grn', 'edit_grn', 'create_invoice', 'edit_invoice', 'create_payment', 'edit_payment'] },
    ]
  },
  {
    key: 'vendor',
    label: 'Vendor',
    permissions: ['view_vendors', 'view_products'],
    submodules: [
      { key: 'vendor-details', label: 'Vendor Details', viewPermissions: ['view_vendors'], editPermissions: [] },
      { key: 'vendor-mapping', label: 'Vendor Brand Mapping', viewPermissions: ['view_vendors'], editPermissions: [] },
      { key: 'vendor-products', label: 'Vendor Product', viewPermissions: ['view_vendors', 'view_products'], editPermissions: [] },
    ]
  },
  {
    key: 'reports',
    label: 'Reports',
    permissions: ['view_reports'],
    submodules: [
      { key: 'vendor-ledger', label: 'Vendor Ledger', viewPermissions: ['view_reports'], editPermissions: [] },
      { key: 'po-ledger', label: 'PO Ledger', viewPermissions: ['view_reports'], editPermissions: [] },
      { key: 'po-reports', label: 'PO Reports', viewPermissions: ['view_reports'], editPermissions: [] },
    ]
  },
  {
    key: 'master',
    label: 'Master Module',
    permissions: ['manage_users', 'manage_roles', 'manage_permissions', 'manage_fields'],
    submodules: [
      { key: 'users', label: 'Users', viewPermissions: ['manage_users'], editPermissions: ['manage_users'] },
      { key: 'roles', label: 'Roles', viewPermissions: ['manage_roles'], editPermissions: ['manage_roles'] },
      { key: 'permissions', label: 'Permissions', viewPermissions: ['manage_permissions'], editPermissions: ['manage_permissions'] },
      { key: 'fields', label: 'Field Configuration', viewPermissions: ['manage_fields'], editPermissions: ['manage_fields'] },
      { key: 'modules', label: 'Module Configuration', viewPermissions: ['manage_permissions'], editPermissions: ['manage_permissions'] },
    ]
  }
];

const getSubmodulePermissions = (submodule) => [...(submodule.viewPermissions || []), ...(submodule.editPermissions || [])];
const getAllModulePermissions = () => Array.from(new Set(MODULE_CONFIGS.flatMap(m => m.submodules.flatMap(getSubmodulePermissions))));

const MasterModule = () => {
  const { data, addUser, updateUser, deleteUser, addRole, updateRole, deleteRole, updatePermissions, updateFieldConfig } = useERP();
  const [activeTab, setActiveTab] = useState('users');

  // User management state
  const [newUser, setNewUser] = useState({ username: '', password: '', name: '', role: '' });
  const [editingUser, setEditingUser] = useState(null);

  // Role management state
  const [newRole, setNewRole] = useState({ id: '', name: '', description: '' });
  const [editingRole, setEditingRole] = useState(null);

  // Permission management state
  const [selectedRole, setSelectedRole] = useState('');
  const [rolePermissions, setRolePermissions] = useState([]);
  const [permissionDirty, setPermissionDirty] = useState(false);

  // Field configuration state
  const [selectedEntity, setSelectedEntity] = useState('products');
  const [selectedFieldRole, setSelectedFieldRole] = useState('');

  // Module configuration state
  const [selectedModuleRole, setSelectedModuleRole] = useState('');
  const [modulePermissions, setModulePermissions] = useState([]);
  const [moduleDirty, setModuleDirty] = useState(false);

  const availablePermissions = [
    'view_dashboard', 'view_pr', 'create_pr', 'edit_pr', 'approve_pr',
    'view_purchase_orders', 'create_po', 'edit_po', 'send_po',
    'view_po', 'create_grn', 'edit_grn', 'create_invoice', 'edit_invoice',
    'create_payment', 'edit_payment', 'view_reports', 'view_products', 'view_vendors',
    'manage_users', 'manage_roles', 'manage_permissions', 'manage_fields'
  ];

  const entities = ['products', 'vendors', 'purchaseOrders'];

  // User management handlers
  const handleAddUser = () => {
    if (newUser.username && newUser.password && newUser.name && newUser.role) {
      addUser(newUser);
      setNewUser({ username: '', password: '', name: '', role: '' });
    }
  };

  const handleEditUser = (user) => {
    setEditingUser(user);
  };

  const handleUpdateUser = () => {
    if (editingUser) {
      updateUser(editingUser.id, editingUser);
      setEditingUser(null);
    }
  };

  const handleDeleteUser = (userId) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      deleteUser(userId);
    }
  };

  // Role management handlers
  const handleAddRole = () => {
    if (newRole.id && newRole.name) {
      addRole(newRole);
      setNewRole({ id: '', name: '', description: '' });
    }
  };

  const handleEditRole = (role) => {
    setEditingRole(role);
  };

  const handleUpdateRole = () => {
    if (editingRole) {
      updateRole(editingRole.id, editingRole);
      setEditingRole(null);
    }
  };

  const handleDeleteRole = (roleId) => {
    if (window.confirm('Are you sure you want to delete this role?')) {
      deleteRole(roleId);
    }
  };

  // Permission management handlers
  const handleRoleSelect = (roleId) => {
    if (permissionDirty && !window.confirm('You have unsaved permission changes. Discard them and switch role?')) {
      return;
    }
    setSelectedRole(roleId);
    setRolePermissions(data.permissions[roleId] || []);
    setPermissionDirty(false);
  };

  const handlePermissionChange = (permission, checked) => {
    let newPermissions;
    if (checked) {
      newPermissions = [...rolePermissions, permission];
    } else {
      newPermissions = rolePermissions.filter(p => p !== permission);
    }
    setRolePermissions(newPermissions);
    setPermissionDirty(true);
  };

  const handleSavePermissions = () => {
    if (!selectedRole) return;
    updatePermissions(selectedRole, rolePermissions);
    setPermissionDirty(false);
    toast.success('Permissions saved successfully');
  };

  const handleResetPermissions = () => {
    if (!selectedRole) return;
    setRolePermissions(data.permissions[selectedRole] || []);
    setPermissionDirty(false);
  };

  // Module configuration handlers
  const expandRolePermissions = (roleId) => {
    const perms = data.permissions[roleId] || [];
    return perms.includes('*') ? availablePermissions : perms;
  };

  const handleModuleRoleSelect = (roleId) => {
    if (moduleDirty && !window.confirm('You have unsaved module configuration changes. Discard them and switch role?')) {
      return;
    }
    setSelectedModuleRole(roleId);
    setModulePermissions(expandRolePermissions(roleId));
    setModuleDirty(false);
  };

  const hasAnyModulePermission = (permissions) =>
    permissions.some(permission => modulePermissions.includes(permission));

  const hasAllModulePermissions = (permissions) =>
    permissions.length > 0 && permissions.every(permission => modulePermissions.includes(permission));

  const applyPermissionToggle = (permissions, checked) => {
    if (checked) {
      setModulePermissions(prev => Array.from(new Set([...prev, ...permissions])));
    } else {
      setModulePermissions(prev => prev.filter(permission => !permissions.includes(permission)));
    }
    setModuleDirty(true);
  };

  const handleSaveModuleConfig = () => {
    if (!selectedModuleRole) return;
    const currentPermissions = expandRolePermissions(selectedModuleRole);
    const modulePermissionSet = new Set(getAllModulePermissions());
    const nonModulePermissions = currentPermissions.filter(permission => !modulePermissionSet.has(permission));
    const nextPermissions = Array.from(new Set([...nonModulePermissions, ...modulePermissions]));
    updatePermissions(selectedModuleRole, nextPermissions);
    setModuleDirty(false);
    toast.success('Module configuration saved successfully');
  };

  const handleResetModuleConfig = () => {
    if (!selectedModuleRole) return;
    setModulePermissions(expandRolePermissions(selectedModuleRole));
    setModuleDirty(false);
  };

  // Field configuration handlers
  const handleFieldConfigChange = (field, configType, value) => {
    updateFieldConfig(selectedEntity, selectedFieldRole, field, {
      ...data.fieldConfigs[selectedEntity]?.[selectedFieldRole]?.[field],
      [configType]: value
    });
  };

  const getFieldConfig = (field) => {
    return data.fieldConfigs[selectedEntity]?.[selectedFieldRole]?.[field] || { visible: true, editable: true, required: false };
  };

  const getEntityFields = (entity) => {
    switch (entity) {
      case 'products':
        return ['name', 'code', 'modelNumber', 'brand', 'category', 'subCategory', 'itemType', 'unit', 'hsnCode', 'gstPercentage', 'description'];
      case 'vendors':
        return ['name', 'contactPerson', 'mobile', 'email', 'gstNumber', 'paymentTerms', 'creditLimit'];
      case 'purchaseOrders':
        return ['vendorId', 'poNumber', 'poDate', 'status', 'paymentTerms'];
      default:
        return [];
    }
  };

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6">Master Module - System Configuration</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
          <TabsTrigger value="fields">Field Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>User Management</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      value={editingUser ? editingUser.username : newUser.username}
                      onChange={(e) => editingUser
                        ? setEditingUser({ ...editingUser, username: e.target.value })
                        : setNewUser({ ...newUser, username: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      value={editingUser ? editingUser.password : newUser.password}
                      onChange={(e) => editingUser
                        ? setEditingUser({ ...editingUser, password: e.target.value })
                        : setNewUser({ ...newUser, password: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      value={editingUser ? editingUser.name : newUser.name}
                      onChange={(e) => editingUser
                        ? setEditingUser({ ...editingUser, name: e.target.value })
                        : setNewUser({ ...newUser, name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="role">Role</Label>
                    <Select
                      value={editingUser ? editingUser.role : newUser.role}
                      onValueChange={(value) => editingUser
                        ? setEditingUser({ ...editingUser, role: value })
                        : setNewUser({ ...newUser, role: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {data.roles.map(role => (
                          <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex gap-2">
                  {editingUser ? (
                    <>
                      <Button onClick={handleUpdateUser}>Update User</Button>
                      <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
                    </>
                  ) : (
                    <Button onClick={handleAddUser}>Add User</Button>
                  )}
                </div>

                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Existing Users</h3>
                  <div className="space-y-2">
                    {data.users.map(user => (
                      <div key={user.id} className="flex items-center justify-between p-3 border rounded">
                        <div>
                          <span className="font-medium">{user.name}</span> ({user.username})
                          <Badge variant="outline" className="ml-2">
                            {data.roles.find(r => r.id === user.role)?.name || user.role}
                          </Badge>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleEditUser(user)}>Edit</Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteUser(user.id)}>Delete</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles">
          <Card>
            <CardHeader>
              <CardTitle>Role Management</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="roleId">Role ID</Label>
                    <Input
                      id="roleId"
                      value={editingRole ? editingRole.id : newRole.id}
                      onChange={(e) => editingRole
                        ? setEditingRole({ ...editingRole, id: e.target.value })
                        : setNewRole({ ...newRole, id: e.target.value })
                      }
                      disabled={!!editingRole}
                    />
                  </div>
                  <div>
                    <Label htmlFor="roleName">Role Name</Label>
                    <Input
                      id="roleName"
                      value={editingRole ? editingRole.name : newRole.name}
                      onChange={(e) => editingRole
                        ? setEditingRole({ ...editingRole, name: e.target.value })
                        : setNewRole({ ...newRole, name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="roleDesc">Description</Label>
                    <Input
                      id="roleDesc"
                      value={editingRole ? editingRole.description : newRole.description}
                      onChange={(e) => editingRole
                        ? setEditingRole({ ...editingRole, description: e.target.value })
                        : setNewRole({ ...newRole, description: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  {editingRole ? (
                    <>
                      <Button onClick={handleUpdateRole}>Update Role</Button>
                      <Button variant="outline" onClick={() => setEditingRole(null)}>Cancel</Button>
                    </>
                  ) : (
                    <Button onClick={handleAddRole}>Add Role</Button>
                  )}
                </div>

                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Existing Roles</h3>
                  <div className="space-y-2">
                    {data.roles.map(role => (
                      <div key={role.id} className="flex items-center justify-between p-3 border rounded">
                        <div>
                          <span className="font-medium">{role.name}</span> ({role.id})
                          <p className="text-sm text-gray-600">{role.description}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleEditRole(role)}>Edit</Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteRole(role.id)}>Delete</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions">
          <Card>
            <CardHeader>
              <CardTitle>Permission Management</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="roleSelect">Select Role</Label>
                  <Select value={selectedRole} onValueChange={handleRoleSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a role to manage permissions" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.roles.map(role => (
                        <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedRole && (
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div>
                        <h3 className="text-lg font-semibold">Permissions for {data.roles.find(r => r.id === selectedRole)?.name}</h3>
                        {permissionDirty && (
                          <p className="text-xs font-semibold text-amber-600 mt-1">Unsaved changes</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleResetPermissions}
                          disabled={!permissionDirty}
                        >
                          Reset
                        </Button>
                        <Button
                          type="button"
                          onClick={handleSavePermissions}
                          disabled={!permissionDirty}
                        >
                          Save Permissions
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      {availablePermissions.map(permission => (
                        <div key={permission} className="flex items-center space-x-2">
                          <Checkbox
                            id={permission}
                            checked={rolePermissions.includes(permission)}
                            onCheckedChange={(checked) => handlePermissionChange(permission, checked)}
                          />
                          <Label htmlFor={permission} className="text-sm">
                            {permission.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules">
          <Card>
            <CardHeader>
              <CardTitle>Module & Sub Module Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-5">
                <div>
                  <Label htmlFor="moduleRoleSelect">Select Role</Label>
                  <Select value={selectedModuleRole} onValueChange={handleModuleRoleSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a role to configure modules" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.roles.map(role => (
                        <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedModuleRole && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold">Modules for {data.roles.find(r => r.id === selectedModuleRole)?.name}</h3>
                        {moduleDirty && (
                          <p className="text-xs font-semibold text-amber-600 mt-1">Unsaved changes</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" onClick={handleResetModuleConfig} disabled={!moduleDirty}>
                          Reset
                        </Button>
                        <Button type="button" onClick={handleSaveModuleConfig} disabled={!moduleDirty}>
                          Save Module Config
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {MODULE_CONFIGS.map(module => {
                        const moduleEnabled = hasAnyModulePermission(module.permissions);
                        return (
                          <div key={module.key} className="border rounded-lg p-4 bg-white">
                            <div className="flex items-center justify-between gap-3 pb-3 border-b">
                              <div>
                                <h4 className="font-semibold text-slate-900">{module.label}</h4>
                                <p className="text-xs text-slate-500">{module.submodules.length} sub module(s)</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Checkbox
                                  id={`module-${module.key}`}
                                  checked={moduleEnabled}
                                  onCheckedChange={(checked) => applyPermissionToggle(module.permissions, checked)}
                                />
                                <Label htmlFor={`module-${module.key}`} className="text-sm">Enable module</Label>
                              </div>
                            </div>

                            <div className="mt-3 space-y-2">
                              {module.submodules.map(submodule => (
                                <div key={submodule.key} className="grid grid-cols-[1fr_auto] gap-3 rounded-md border bg-slate-50 px-3 py-2">
                                  <div>
                                    <p className="text-sm font-semibold text-slate-800">{submodule.label}</p>
                                    <p className="text-[11px] text-slate-500">
                                      View: {(submodule.viewPermissions || []).map(p => p.replace(/_/g, ' ')).join(', ') || 'Included'}
                                      {(submodule.editPermissions || []).length > 0 && ` | Edit: ${submodule.editPermissions.map(p => p.replace(/_/g, ' ')).join(', ')}`}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                      <Checkbox
                                        id={`submodule-${module.key}-${submodule.key}-view`}
                                        checked={hasAllModulePermissions(submodule.viewPermissions || [])}
                                        onCheckedChange={(checked) => applyPermissionToggle(submodule.viewPermissions || [], checked)}
                                      />
                                      <Label htmlFor={`submodule-${module.key}-${submodule.key}-view`} className="text-xs">View</Label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Checkbox
                                        id={`submodule-${module.key}-${submodule.key}-edit`}
                                        checked={hasAllModulePermissions(submodule.editPermissions || [])}
                                        disabled={(submodule.editPermissions || []).length === 0}
                                        onCheckedChange={(checked) => {
                                          const editPermissions = submodule.editPermissions || [];
                                          applyPermissionToggle([...(submodule.viewPermissions || []), ...editPermissions], checked);
                                        }}
                                      />
                                      <Label htmlFor={`submodule-${module.key}-${submodule.key}-edit`} className="text-xs">Edit</Label>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fields">
          <Card>
            <CardHeader>
              <CardTitle>Field Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="entitySelect">Entity</Label>
                    <Select value={selectedEntity} onValueChange={setSelectedEntity}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {entities.map(entity => (
                          <SelectItem key={entity} value={entity}>
                            {entity.charAt(0).toUpperCase() + entity.slice(1)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="fieldRoleSelect">Role</Label>
                    <Select value={selectedFieldRole} onValueChange={setSelectedFieldRole}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {data.roles.map(role => (
                          <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedEntity && selectedFieldRole && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">
                      Field Configuration for {selectedEntity} - {data.roles.find(r => r.id === selectedFieldRole)?.name}
                    </h3>
                    <div className="space-y-4">
                      {getEntityFields(selectedEntity).map(field => {
                        const config = getFieldConfig(field);
                        return (
                          <div key={field} className="flex items-center justify-between p-3 border rounded">
                            <span className="font-medium capitalize">{field.replace(/([A-Z])/g, ' $1')}</span>
                            <div className="flex items-center gap-4">
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${field}-visible`}
                                  checked={config.visible}
                                  onCheckedChange={(checked) => handleFieldConfigChange(field, 'visible', checked)}
                                />
                                <Label htmlFor={`${field}-visible`} className="text-sm">Visible</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${field}-editable`}
                                  checked={config.editable}
                                  onCheckedChange={(checked) => handleFieldConfigChange(field, 'editable', checked)}
                                />
                                <Label htmlFor={`${field}-editable`} className="text-sm">Editable</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${field}-required`}
                                  checked={config.required}
                                  onCheckedChange={(checked) => handleFieldConfigChange(field, 'required', checked)}
                                />
                                <Label htmlFor={`${field}-required`} className="text-sm">Required</Label>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MasterModule;
